export enum Collection {
	Feega = 'feega',
	RetroDesktop = 'retro-desktop',
	Glitch = 'glitch'
}

export interface CollectionInfo {
	label: string;
	order: number;
}

export const COLLECTIONS: Readonly<Record<Collection, CollectionInfo>> = {
	[Collection.Feega]: { label: 'Feega', order: 0 },
	[Collection.RetroDesktop]: { label: 'Retro desktop', order: 1 },
	[Collection.Glitch]: { label: 'Glitch', order: 2 }
};

export function collectionsOf(items: readonly { collection: Collection }[]): Collection[] {
	const present = new Set(items.map((item) => item.collection));
	return [...present].sort((a, b) => COLLECTIONS[a].order - COLLECTIONS[b].order);
}

export const ANY_COLLECTION = 'all';

export type CollectionChoice = Collection | typeof ANY_COLLECTION;

export function inCollection(item: { collection: Collection }, choice: CollectionChoice): boolean {
	return choice === ANY_COLLECTION || item.collection === choice;
}

export interface CollectionOption {
	id: CollectionChoice;
	label: string;
	count: number;
}

export const collectionChoices = (items: readonly { collection: Collection }[]): CollectionOption[] => [
	{ id: ANY_COLLECTION, label: 'All', count: items.length },
	...collectionsOf(items).map((id) => ({ id, label: COLLECTIONS[id].label, count: items.filter((item) => item.collection === id).length }))
];
