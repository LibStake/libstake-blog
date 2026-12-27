// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import mermaid from 'astro-mermaid';
import { defineConfig } from 'astro/config';
import satteriCallouts from 'satteri-callouts';
import { blogLinks } from './src/blog-links.ts';

// The same palette as src/styles/tokens.css: Mermaid calculates shades itself and cannot read CSS variables.
const diagramColors = {
	darkMode: true,
	background: '#1b202b',
	mainBkg: '#262c3a',
	primaryColor: '#262c3a',
	primaryTextColor: '#d5d9e1',
	primaryBorderColor: '#a2a9b9',
	secondaryColor: '#3a4151',
	tertiaryColor: '#1b202b',
	lineColor: '#a2a9b9',
	edgeLabelBackground: '#1b202b',
	dropShadow: 'none',
	textColor: '#d5d9e1',
	noteBkgColor: '#3a3224',
	noteTextColor: '#f8e5c7',
	noteBorderColor: '#e6c389',
	fontFamily: 'system-ui, sans-serif',
};

export default defineConfig({
	site: 'https://blog.libstake.com',
	integrations: [
		mermaid({ enableLog: false, theme: 'base', autoTheme: false, mermaidConfig: { themeVariables: diagramColors } }),
		sitemap({ filter: (page) => !/\/(category|series)\/[^/]+\/post\//.test(page) }),
	],
	markdown: {
		processor: satteri({ hastPlugins: [satteriCallouts(), blogLinks] }),
	},
});
