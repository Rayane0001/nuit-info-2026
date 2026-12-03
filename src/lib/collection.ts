import data from '../data/collection.json';

export type Wall = 'premiere' | 'derniere';
export type Sourced = { text: string; source: string };
export type Exhibit = (typeof data.exhibits)[number] & { wall: Wall };
export type Memory = (typeof data.memories)[number] & { wall: Wall; mirror?: string };
export type Plaque = (typeof data.plaques)[number];
export type BluffCard = (typeof data.bluff)[number];

export const exhibits = data.exhibits as Exhibit[];
export const line = data.line;
export const memories = data.memories as Memory[];
export const plaques: Plaque[] = data.plaques;
export const plaquesSource = data.plaquesSource;
export const bluff: BluffCard[] = data.bluff;
export const injection = data.injection;

export const memoryIds = memories.map((m) => m.id);

export function memoryById(id: string): Memory {
	const m = memories.find((x) => x.id === id);
	if (!m) throw new Error(`Unknown memory id: ${id}`);
	return m;
}

/** Future Nuits 2027 → 2046; a saved memory engraves the plaque of its own year. */
export const futureYears = Array.from({ length: 20 }, (_, i) => 2027 + i);
