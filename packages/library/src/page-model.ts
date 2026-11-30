import type { Collection } from './collections';

export const PAGE_CATEGORY = 'page';

const PRO_TIER = 'pro';
const FREE_TIER = 'free';

export type PageShape = { id: string; name: string; description: string; tags: string[]; collection: Collection; parts: string[] };

export type Listing = { id: string; name: string; category: string; tier: string; collection: Collection };

export type PageListing = Listing & { description: string; tags: string[]; parts: string[] };

export function pagePartsOf<T extends Listing>(page: PageShape, items: readonly T[]): T[] {
	return page.parts.map((id) => {
		const found = items.find((item) => item.id === id);
		if (!found) {
			throw new Error(`Library page ${page.id}: no part ${id}`);
		}
		if (found.category === PAGE_CATEGORY) {
			throw new Error(`Library page ${page.id}: part ${id} is a page`);
		}
		return found;
	});
}

export const pageTier = (parts: readonly { tier: string }[]): string => (parts.some((part) => part.tier === PRO_TIER) ? PRO_TIER : FREE_TIER);

type Fonts = readonly { family: string; weights: readonly number[] }[];

export function pageFonts(parts: readonly { fonts: Fonts }[]): { family: string; weights: number[] }[] {
	const weights = new Map<string, Set<number>>();
	for (const font of parts.flatMap((part) => part.fonts)) {
		weights.set(font.family, new Set([...(weights.get(font.family) ?? []), ...font.weights]));
	}
	return [...weights].map(([family, set]) => ({ family, weights: [...set].sort((a, b) => a - b) }));
}

export const pageListing = (page: PageShape, items: readonly Listing[]): PageListing => ({
	...page,
	category: PAGE_CATEGORY,
	tier: pageTier(pagePartsOf(page, items))
});

export const libraryListings = (items: readonly Listing[], pages: readonly PageShape[]): Listing[] => [...items, ...pages.map((page) => pageListing(page, items))];
