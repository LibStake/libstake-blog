import { type CollectionEntry, getCollection, render } from 'astro:content';
import { slug } from 'github-slugger';
import { resolveLinks } from './blog-links';

type Entry = CollectionEntry<'posts'> | CollectionEntry<'pages'>;
type Published<E extends Entry> = E & { data: Extract<E['data'], { publish: true }> };

interface Link {
	name: string;
	url: string;
}

export type Post = Published<CollectionEntry<'posts'>> & { url: string; sections: Link[] };
export type Page = Published<CollectionEntry<'pages'>> & { url: string };

export interface Section extends Link {
	id: string;
	description: string;
	posts: Post[];
	index?: Page;
}

const reservedPageUrls = ['/post', '/category', '/series', '/tag', '/404'];
const sectionDepth = { category: 1, series: 2 };

const isPublished = <E extends Entry>(entry: E): entry is Published<E> => entry.data.publish;

const foldersOf = (id: string) => id.split('/').slice(0, -1);

const indexIdOf = (folders: string[]) => [...folders, 'index'].join('/');

function urlOf(id: string, customSlug?: string | null) {
	if (id === 'index') return '/';

	const isIndex = id.endsWith('/index');
	const folders = foldersOf(id);
	if (folders.length > sectionDepth.series) {
		throw new Error(`${id}.md: 폴더는 <카테고리>/<시리즈>/ 두 단계까지만 쓸 수 있습니다.`);
	}

	const name = isIndex ? folders.at(-1)! : id.split('/').at(-1)!;
	const value = customSlug || slug(name);
	if (!/^[a-z0-9_-]+$/.test(value)) {
		throw new Error(`${id}.md: slug에 영문 소문자, 숫자, 하이픈으로 주소를 지정해야 합니다. (지금 값: ${value})`);
	}

	if (isIndex) return folders.length === sectionDepth.series ? `/series/${value}` : `/category/${value}`;
	return folders.length > 0 ? `/post/${value}` : `/${value}`;
}

function assertUniqueUrls(items: { url: string; source: string }[]) {
	const sources = new Map<string, string>();
	for (const { url, source } of items) {
		if (sources.has(url)) throw new Error(`주소 ${url}이(가) 겹칩니다: ${sources.get(url)}, ${source}`);
		sources.set(url, source);
	}
}

export async function getPublishedPosts(): Promise<Post[]> {
	const pages = await getCollection('pages');
	const slugs = new Map(pages.map(({ id, data }) => [id, data.slug]));

	const entries = await getCollection('posts', isPublished<CollectionEntry<'posts'>>);
	const posts = entries.map((entry) => ({
		...entry,
		url: urlOf(entry.id, entry.data.slug),
		sections: foldersOf(entry.id).map((name, i, folders) => {
			const indexId = indexIdOf(folders.slice(0, i + 1));
			return { name, url: urlOf(indexId, slugs.get(indexId)) };
		}),
	}));

	assertUniqueUrls(posts.map(({ id, url }) => ({ url, source: id })));
	return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getPublishedPages(): Promise<Page[]> {
	const entries = await getCollection('pages', isPublished<CollectionEntry<'pages'>>);
	const pages = entries.map((entry) => ({ ...entry, url: urlOf(entry.id, entry.data.slug) }));

	const reserved = pages.find(({ url }) => reservedPageUrls.includes(url));
	if (reserved) throw new Error(`${reserved.id}.md: ${reserved.url}은(는) 블로그가 이미 쓰는 주소입니다.`);
	assertUniqueUrls(pages.map(({ id, url }) => ({ url, source: id })));
	return pages;
}

export async function getBlogDescription() {
	const pages = await getCollection('pages');
	return pages.find(({ id }) => id === 'index')?.data.description || 'LibStake 블로그';
}

export async function getSections(kind: keyof typeof sectionDepth) {
	const depth = sectionDepth[kind];
	const label = kind === 'category' ? '카테고리' : '시리즈';
	const pages = await getCollection('pages');
	const descriptions = new Map(pages.map(({ id, data }) => [id, data.description]));
	const sections = new Map<string, Section>();

	for (const page of await getPublishedPages()) {
		const folders = foldersOf(page.id);
		if (folders.length === depth) {
			sections.set(page.id, {
				id: page.id,
				name: folders.at(-1)!,
				url: page.url,
				description: page.data.description,
				posts: [],
				index: page,
			});
		}
	}
	for (const post of await getPublishedPosts()) {
		const link = post.sections[depth - 1];
		if (!link) continue;
		const id = indexIdOf(foldersOf(post.id).slice(0, depth));
		const description = descriptions.get(id) || `${link.name} ${label}의 글 모음`;
		const section = sections.get(id) ?? { ...link, id, description, posts: [] };
		section.posts.push(post);
		sections.set(id, section);
	}

	assertUniqueUrls([...sections.values()].map(({ id, url }) => ({ url, source: id })));
	return [...sections.values()];
}

export const formatDate = (date: Date) => date.toISOString().slice(0, 10);

export const tagUrl = (tag: string) => `/tag/${slug(tag)}`;

export async function getTags() {
	const tags = new Map<string, Post[]>();
	for (const post of await getPublishedPosts()) {
		for (const tag of new Set(post.data.tags)) tags.set(tag, [...(tags.get(tag) ?? []), post]);
	}

	const items = [...tags].map(([name, posts]) => ({ name, url: tagUrl(name), posts }));
	assertUniqueUrls(items.map(({ name, url }) => ({ url, source: name })));
	return items;
}

export async function renderEntry(entry: Post | Page) {
	const targets = [
		...(await getPublishedPosts()),
		...(await getPublishedPages()),
		...(await getSections('category')),
		...(await getSections('series')),
	];
	const urls = new Map(targets.map(({ id, url }) => [id, url]));

	const { html, brokenIds } = resolveLinks(entry.rendered!.html, urls);
	if (brokenIds.length > 0) {
		throw new Error(`${entry.id}.md: 공개되지 않은 문서로 연결된 링크: ${brokenIds.join(', ')}`);
	}

	const { Content } = await render({ ...entry, rendered: { ...entry.rendered, html } });
	return Content;
}
