import { describe, expect, it } from 'vitest';
import { buildCatalog, composedPage, type CatalogItem } from './catalog';
import { PAGE_CATEGORY, loadPages } from './index';

const catalog = buildCatalog();

const part = (id: string, tier: 'free' | 'pro', weights: number[]): CatalogItem => ({
	id,
	name: id,
	description: id,
	category: 'section',
	tags: [],
	frameworks: ['html', 'svelte', 'react', 'vue', 'astro'],
	dependencies: [],
	fonts: [{ family: 'Inter Tight', weights }],
	tier,
	collection: 'feega' as CatalogItem['collection'],
	component: id,
	files: { svelte: [], react: [], vue: [], astro: [] },
	page: `<!doctype html><html><head><style>.${id}{}</style></head><body><p>${id}</p></body></html>`,
	parts: []
});

const manifest = (parts: string[]) => ({ id: 'home', name: 'Home', description: 'd', tags: [], collection: 'feega' as CatalogItem['collection'], parts });

describe('composed pages', () => {
	it('lists the landing page with its parts in order', () => {
		const landing = catalog.items.find((item) => item.id === 'landing')!;

		expect(landing.category).toBe(PAGE_CATEGORY);
		expect(landing.tier).toBe('free');
		expect(landing.parts).toEqual(loadPages().find((page) => page.id === 'landing')!.parts);
		expect(landing.page).toContain('fl-navbar');
		expect(landing.page.indexOf('fl-navbar')).toBeLessThan(landing.page.indexOf('fl-footer'));
	});

	it('composes the glitch landing from the glitch parts', () => {
		const glitch = catalog.items.find((item) => item.id === 'glitch-landing')!;

		expect(glitch.category).toBe(PAGE_CATEGORY);
		expect(glitch.tier).toBe('pro');
		expect(glitch.collection).toBe('glitch');
		expect(glitch.parts).toEqual(['glitch-hero', 'glitch-logos', 'glitch-features', 'glitch-steps', 'glitch-pricing', 'glitch-cta', 'glitch-footer']);
	});

	it('composes the retro desktop and the retro web from the retro parts', () => {
		const pages = ['retro-desktop', 'retro-web'].map((id) => catalog.items.find((item) => item.id === id)!);

		expect(pages.map((page) => [page.category, page.tier, page.collection])).toEqual([
			[PAGE_CATEGORY, 'pro', 'retro-desktop'],
			[PAGE_CATEGORY, 'pro', 'retro-desktop']
		]);
		expect(pages[0].parts[0]).toBe('retro-desktop-scene');
		expect(pages[1].parts).toEqual(['retro-web-nav', 'retro-web-hero', 'retro-web-article']);
	});

	it('gives plain items no parts', () => {
		expect(catalog.items.find((item) => item.id === 'pricing')!.parts).toEqual([]);
	});

	it('is pro when any part is pro', () => {
		const page = composedPage(manifest(['a', 'b']), [part('a', 'free', [400]), part('b', 'pro', [600])]);

		expect(page.tier).toBe('pro');
	});

	it('needs the fonts of every part, once', () => {
		const page = composedPage(manifest(['a', 'b']), [part('a', 'free', [400]), part('b', 'free', [400, 600])]);

		expect(page.fonts).toEqual([{ family: 'Inter Tight', weights: [400, 600] }]);
	});

	it('refuses a missing part', () => {
		expect(() => composedPage(manifest(['a', 'nope']), [part('a', 'free', [400])])).toThrow(/nope/);
	});

	it('refuses a page inside a page', () => {
		const inner = { ...part('inner', 'free', [400]), category: PAGE_CATEGORY };

		expect(() => composedPage(manifest(['inner']), [inner])).toThrow(/inner/);
	});
});
