export const TICK_MS = 6000;
export const IDLE_MS = 8000;

/** jetons: memory id → jetons placed on it. Alive ids are in display order. */
export type Stake = { alive: string[]; jetons: Record<string, number>; unplaced: number };

/**
 * The memory the clock takes next, or null when it must stop.
 * It never takes a staked memory, and stops when the memories left are exactly
 * what the jetons can still reach, so the visitor can always place all three.
 */
export function nextToErase({ alive, jetons, unplaced }: Stake): string | null {
	const staked = alive.filter((id) => jetons[id]).length;
	if (alive.length <= staked + unplaced) return null;
	return alive.findLast((id) => !jetons[id]) ?? null;
}

export const placedCount = (jetons: Record<string, number>) => Object.values(jetons).reduce((a, b) => a + b, 0);

/** The same clock replayed on the server for a visitor without a browser (an AI), from its ticket's age. */
export function aliveAfter(elapsedMs: number, ids: string[], jetons: Record<string, number>, jetonsTotal = 3): string[] {
	const alive = [...ids];
	const unplaced = jetonsTotal - placedCount(jetons);
	for (let i = 0; i < Math.floor(elapsedMs / TICK_MS); i++) {
		const id = nextToErase({ alive, jetons, unplaced });
		if (!id) break;
		alive.splice(alive.indexOf(id), 1);
	}
	return alive;
}
