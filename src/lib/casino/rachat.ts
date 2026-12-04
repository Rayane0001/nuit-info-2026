import { memories, type Memory } from '#lib/collection.ts';

/** Where the browser keeps the memory bought back in the room, for the museum ticket (nothing is sent). */
export const RACHAT_KEY = 'souvenir-rachete';

/** The memories of 2046 a deal plays for, one per duel: fixed by the deal, so the goal on the door is the one paid at the end. */
export const souvenir = (seed: number, rang = 0): Memory => memories[(seed + rang) % memories.length];

/** The memory a ticket shows as bought back, or none when the browser holds nothing readable. */
export const rachete = (storage: Pick<Storage, 'getItem'>): Memory | null => memories.find((m) => m.id === storage.getItem(RACHAT_KEY)) ?? null;
