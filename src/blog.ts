import { type CollectionEntry, getCollection, render } from 'astro:content';
import { slug } from 'github-slugger';
import { resolveLinks } from './blog-links';

type Entry = CollectionEntry<'posts' | 'pages' | 'indexes'>;
type Published<E extends Entry> = E & { data: Extract<E['data'], { publish: true }> };

interface Link {
	name: string;
	url: string;
}

export type Post = Published<CollectionEntry<'posts'>> & { url: string; sections: Link[] };
export type Page = Published<CollectionEntry<'pages'>> & { url: string };
export type Index = Published<CollectionEntry<'indexes'>> & { url: string };

export interface Section extends Link {
	id: string;
	title: string;
	description: string;
	posts: Post[];
	index?: Index;
}

export const blogName = 'LibStake Blog';

const reservedPageUrls = ['/post', '/category', '/series', '/tag', '/404'];
const sectionDepth = { category: 1, series: 2 };

const isPublished = <E extends Entry>(entry: E): entry is Published<E> => entry.data.publish;

export const hasBody = (entry: Entry) => Boolean(entry.body?.trim());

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
		throw new Error(`${id}.md: 공개된 문서의 slug에 영문 소문자, 숫자, 하이픈으로 주소를 적어야 합니다. (지금 값: ${value})`);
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

async function getPublishedIndexes(): Promise<Map<string, Index>> {
	const entries = await getCollection('indexes', isPublished<CollectionEntry<'indexes'>>);
	return new Map(entries.map((entry) => [entry.id, { ...entry, url: urlOf(entry.id, entry.data.slug) }]));
}

export async function getPublishedPosts(): Promise<Post[]> {
	const indexes = await getPublishedIndexes();
	const entries = await getCollection('posts', isPublished<CollectionEntry<'posts'>>);
	const posts = entries.map((entry) => ({
		...entry,
		url: urlOf(entry.id, entry.data.slug),
		sections: foldersOf(entry.id).map((name, i, folders) => {
			const indexId = indexIdOf(folders.slice(0, i + 1));
			return { name, url: indexes.get(indexId)?.url ?? urlOf(indexId) };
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

export async function getBlogIndex() {
	const index = (await getPublishedIndexes()).get('index');
	return {
		title: index?.data.title || blogName,
		description: index?.data.description || 'LibStake 블로그',
		index,
	};
}

export async function getSections(kind: keyof typeof sectionDepth): Promise<Section[]> {
	const depth = sectionDepth[kind];
	const label = kind === 'category' ? '카테고리' : '시리즈';
	const indexes = await getPublishedIndexes();
	const postsById = new Map<string, Post[]>();

	for (const index of indexes.values()) {
		if (foldersOf(index.id).length === depth && hasBody(index)) postsById.set(index.id, []);
	}
	for (const post of await getPublishedPosts()) {
		if (post.sections.length < depth) continue;
		const id = indexIdOf(foldersOf(post.id).slice(0, depth));
		postsById.set(id, [...(postsById.get(id) ?? []), post]);
	}

	const sections = [...postsById].map(([id, posts]) => {
		const index = indexes.get(id);
		const name = foldersOf(id).at(-1)!;
		return {
			id,
			name,
			url: index?.url ?? urlOf(id),
			title: index?.data.title || name,
			description: index?.data.description || `${name} ${label}의 글 모음`,
			posts,
			index,
		};
	});
	assertUniqueUrls(sections.map(({ id, url }) => ({ url, source: id })));
	return sections;
}

export const formatDate = (date: Date) => date.toISOString().slice(0, 10);

/** Lets a document's cover keep its identity across pages, so the browser animates one into the other. */
export const coverTransition = (url: string) => `view-transition-name: cover${url.replace(/\/$/, '').replaceAll('/', '-')}`;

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

export async function renderEntry(entry: Post | Page | Index) {
	const targets = [
		{ id: 'index', url: '/' },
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

	return render({ ...entry, rendered: { ...entry.rendered, html } });
}
