import { describe, expect, it } from 'vitest';
import { PRO_DIR, loadItems, loadPages } from './index';
import { PAGE_CATEGORY, libraryListings, pageListing } from './page-model';

const items = [...loadItems(), ...loadItems(PRO_DIR)];
const page = (parts: string[]) => ({ id: 'home', name: 'Home', description: 'd', tags: [], collection: 'feega' as const, parts });
const part = (id: string, tier: string, category = 'section') => ({ id, name: id, category, tier, collection: 'feega' as const });

describe('page listing', () => {
	it('is pro when any part is pro, free otherwise', () => {
		expect(pageListing(page(['a', 'b']), [part('a', 'free'), part('b', 'pro')]).tier).toBe('pro');
		expect(pageListing(page(['a']), [part('a', 'free')]).tier).toBe('free');
	});

	it('is a page, keeping its parts in order', () => {
		const listing = pageListing(page(['b', 'a']), [part('a', 'free'), part('b', 'free')]);
		expect(listing.category).toBe(PAGE_CATEGORY);
		expect(listing.parts).toEqual(['b', 'a']);
	});

	it('refuses a missing part or a page as part', () => {
		expect(() => pageListing(page(['nope']), [])).toThrow(/nope/);
		expect(() => pageListing(page(['p']), [part('p', 'free', PAGE_CATEGORY)])).toThrow(/p is a page/);
	});

	it('lists items and then the real pages, glitch landing pro and landing free', () => {
		const listings = libraryListings(items, loadPages());
		expect(listings.length).toBe(items.length + loadPages().length);
		expect(listings.find((one) => one.id === 'glitch-landing')?.tier).toBe('pro');
		expect(listings.find((one) => one.id === 'landing')?.tier).toBe('free');
	});
});
