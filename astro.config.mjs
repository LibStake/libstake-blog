// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import mermaid from 'astro-mermaid';
import { defineConfig } from 'astro/config';
import satteriCallouts from 'satteri-callouts';
import { blogLinks } from './src/blog-links.ts';

// https://astro.build/config
export default defineConfig({
	site: 'https://blog.libstake.com',
	integrations: [
		mermaid({ enableLog: false }),
		sitemap({ filter: (page) => !/\/(category|series)\/[^/]+\/post\//.test(page) }),
	],
	markdown: {
		processor: satteri({ hastPlugins: [satteriCallouts(), blogLinks] }),
	},
});
