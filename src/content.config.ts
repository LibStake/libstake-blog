import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const load = (...pattern: string[]) =>
	glob({
		base: './src/content/blog',
		pattern: [...pattern, '!**/assets/**'],
		generateId: ({ entry }) => entry.replace(/\.md$/, '').normalize(),
	});

const slug = z.string().nullish();

const draft = z.object({ publish: z.literal(false), slug });

const draftPage = draft.extend({ description: z.string().nullish() });

const publishedPage = z.object({
	publish: z.literal(true),
	slug,
	title: z.string().min(1),
	description: z.string().min(1),
});

const publishedPost = publishedPage.extend({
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
		schema: z.discriminatedUnion('publish', [publishedPost, draft]),
	}),
	pages: defineCollection({
		loader: load('*.md', '**/index.md'),
		schema: z.discriminatedUnion('publish', [publishedPage, draftPage]),
	}),
};
