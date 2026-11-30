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

type Collected = { collection: Collection };

const countIn = (items: readonly Collected[], id: Collection) => items.filter((item) => item.collection === id).length;

export const collectionChoices = (items: readonly Collected[], matching: readonly Collected[] = items): CollectionOption[] => [
	{ id: ANY_COLLECTION, label: 'All', count: matching.length },
	...collectionsOf(items).map((id) => ({ id, label: COLLECTIONS[id].label, count: countIn(matching, id) }))
];
