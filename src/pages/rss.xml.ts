import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { blogName, getBlogIndex, getPublishedPosts } from '../blog';

export async function GET({ site }: APIContext) {
	const { description } = await getBlogIndex();
	const posts = await getPublishedPosts();
	return rss({
		title: blogName,
		description,
		site: site!,
		customData: '<language>ko</language>',
		items: posts.map(({ url, data }) => ({
			link: url,
			title: data.title,
			description: data.description,
			pubDate: data.date,
			categories: data.tags,
		})),
	});
}
