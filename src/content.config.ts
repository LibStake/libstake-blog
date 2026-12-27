import { defineCollection, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const load = (...pattern: string[]) =>
	glob({
		base: './src/content/blog',
		pattern: [...pattern, '!**/assets/**'],
		generateId: ({ entry }) => entry.replace(/\.md$/, '').normalize(),
	});

const visibleByDefault = z
	.boolean()
	.nullish()
	.transform((visible) => visible ?? true);

const draft = z.object({ publish: z.literal(false) });

const publishedIndex = ({ image }: SchemaContext) =>
	z.object({
		publish: z.literal(true),
		slug: z.string().nullish(),
		title: z.string().nullish(),
		description: z.string().nullish(),
		cover: image().nullish(),
		sidebar: visibleByDefault,
		toc: visibleByDefault,
	});

/** The blog's own index also holds the images used around every page. */
const publishedBlogIndex = (context: SchemaContext) =>
	publishedIndex(context).extend({
		profile: context.image().nullish(),
		favicon: context.image().nullish(),
	});

const publishedPage = (context: SchemaContext) =>
	publishedIndex(context).extend({
		title: z.string().min(1),
		description: z.string().min(1),
	});

const publishedPost = (context: SchemaContext) =>
	publishedPage(context).extend({
		date: z.date(),
		updated: z.date().nullish(),
		tags: z
			.array(z.string())
			.nullish()
			.transform((tags) => tags ?? []),
	});

export const collections = {
	posts: defineCollection({
		loader: load('*/**/*.md', '!**/index.md'),
		schema: (context) => z.discriminatedUnion('publish', [publishedPost(context), draft]),
	}),
	pages: defineCollection({
		loader: load('*.md', '!index.md'),
		schema: (context) => z.discriminatedUnion('publish', [publishedPage(context), draft]),
	}),
	indexes: defineCollection({
		loader: load('**/index.md'),
		schema: (context) => z.discriminatedUnion('publish', [publishedBlogIndex(context), draft]),
	}),
};
