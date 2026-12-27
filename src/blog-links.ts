import { slug } from 'github-slugger';
import { defineHastPlugin } from 'satteri';

const blogDir = '/src/content/blog/';
const linkPattern = /href="entry:([^"#]*)/g;

/** Replaces links between Markdown files with `entry:<id>` placeholders. */
export const blogLinks = defineHastPlugin({
	name: 'blog-links',
	element: {
		filter: ['a'],
		visit(node, ctx) {
			const { href } = node.properties;
			if (typeof href !== 'string' || URL.canParse(href)) return;

			const [path, ...headings] = decodeURIComponent(href).split('#');
			const hash = headings.length > 0 ? `#${slug(headings.at(-1)!)}` : '';

			if (path === '') {
				ctx.setProperty(node, 'href', hash);
			} else if (path.endsWith('.md')) {
				const file = decodeURIComponent(new URL(path, ctx.fileURL).pathname);
				const id = (file.split(blogDir)[1] ?? path).replace(/\.md$/, '').normalize();
				ctx.setProperty(node, 'href', `entry:${encodeURIComponent(id)}${hash}`);
			}
		},
	},
});

export function resolveLinks(html: string, urls: Map<string, string>) {
	const brokenIds = new Set<string>();
	const resolved = html.replace(linkPattern, (link, encodedId) => {
		const id = decodeURIComponent(encodedId);
		const url = urls.get(id);
		if (!url) brokenIds.add(id);
		return url ? `href="${url}` : link;
	});
	return { html: resolved, brokenIds: [...brokenIds] };
}
