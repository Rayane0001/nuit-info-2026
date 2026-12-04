import type { decor } from './decor.ts';
import { LANE, pocketAngle } from './meubles.ts';
import type { Spot } from './plan.ts';
import { BANDE } from './rouleaux.ts';

const SPIN = 4.2;
const RACE = 6;
/** Before a bet the runners stand in a row across the track, a step apart, turned toward the visitor. */
const ROW = 0.78;
const TURN = 0.95;
const REEL = 22;
const ease = (k: number) => 1 - Math.pow(1 - k, 4);

/** The tables' own motion. None of it decides anything: each shows a result the rules already drew. `onstop` rings when a reel locks. */
export function createTables(set: ReturnType<typeof decor>, reduced: boolean, onstop: () => void) {
	let spin: { start: number; n: number; done: () => void } | null = null;
	let ballRest = 0;
	let lit = 0;
	const at = [0, 7, 14];
	let leverAt = -1;
	let reelRun: { stops: number[]; until: number[]; locked: boolean[]; done: () => void } | null = null;
	/** Where each animal stands on the track (0 start, 1 finish) once a race is run. */
	let lanes: number[] | null = null;
	let raceRun: { start: number; rank: number[]; done: () => void } | null = null;
	/** The animal under the pointer or a button, and the one the visitor has bet on. */
	let hinted: number | null = null;
	let chosen: number | null = null;
	/** While the visitor chooses, the runners parade: n° 1 to 4 left to right, like their betting slips; `spread` eases them to the line and back. */
	let parading = false;
	let spread = 0;
	let time = 0;

	/** The ball circles against the wheel, slows, and drops into the pocket that was drawn. */
	function spinTo(n: number): Promise<void> {
		set.roulette.light(null);
		if (reduced) {
			ballRest = pocketAngle(n);
			set.roulette.light(n);
			return Promise.resolve();
		}
		return new Promise((done) => (spin = { start: time, n, done }));
	}

	/** Reels lock left to right on the stops drawn; with `suspense` the last one keeps turning a moment longer. */
	function pull(stops: number[], suspense: boolean): Promise<void> {
		if (reduced) {
			stops.forEach((stop, i) => (at[i] = stop));
			return Promise.resolve();
		}
		leverAt = time;
		const until = stops.map((_, i) => time + 0.9 + i * 0.55 + (suspense && i === 2 ? 1.1 : 0));
		return new Promise((done) => (reelRun = { stops, until, locked: stops.map(() => false), done }));
	}

	const placed = (rank: number[]) => rank.map((r) => 1 - r * 0.06);
	/** `ordre` lists the lanes first to last: the race only shows the order that was drawn. */
	function race(ordre: number[]): Promise<void> {
		const rank = ordre.map((_, lane) => ordre.indexOf(lane));
		if (reduced) {
			lanes = placed(rank);
			return Promise.resolve();
		}
		// Runners still on parade get half a second to take their lanes.
		return new Promise((done) => (raceRun = { start: time + (spread > 0.1 ? 0.5 : 0), rank, done }));
	}

	function update(dt: number, spot: Spot, shake: number) {
		time += dt;
		const calm = reduced ? 0 : 1;

		// Roulette: the wheel always turns a little; a spin eases the ball into its pocket.
		const { wheel, ball, radius } = set.roulette;
		wheel.rotation.y -= dt * 0.35 * calm;
		let rel = 0;
		let r = radius;
		let y = 1.07;
		if (spin) {
			const k = Math.min(1, (time - spin.start) / SPIN);
			rel = (1 - ease(k)) * Math.PI * 2 * 8;
			r = radius + (1 - ease(Math.min(1, k * 1.25))) * 0.26;
			y = 1.07 + Math.abs(Math.sin(k * Math.PI * 7)) * 0.07 * (1 - k);
			ballRest = pocketAngle(spin.n);
			if (k === 1) {
				set.roulette.light(spin.n);
				spin.done();
				spin = null;
			}
		}
		const a = ballRest - wheel.rotation.y + rel;
		ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
		set.roulette.rim.scale.setScalar(1 + shake * 0.25);
		const step = Math.floor(time * (spin ? 8 : 2.5) * calm);
		if (step !== lit) set.roulette.chase((lit = step));

		// Slot machine: each reel runs down its strip, then locks on its stop with a small bounce.
		if (reelRun) {
			const run = reelRun;
			run.stops.forEach((stop, i) => {
				if (run.locked[i]) return;
				if (time < run.until[i]) return void (at[i] = (at[i] + dt * REEL) % BANDE.length);
				run.locked[i] = true;
				at[i] = stop;
				onstop();
			});
			if (run.locked.every(Boolean) && time > run.until[2] + 0.25) {
				reelRun = null;
				run.done();
			}
		}
		const pulled = time - leverAt;
		set.machine.arm.rotation.x = pulled < 0.45 ? Math.sin((pulled / 0.45) * Math.PI) * 1.1 : 0;
		set.machine.reels.forEach((show, i) => {
			const since = reelRun?.locked[i] ? time - reelRun.until[i] : 1;
			show(at[i] + (since < 0.25 ? Math.sin((since / 0.25) * Math.PI) * 0.18 : 0));
		});

		// Race: the animals wait on the line, run with the lead changing hands, and finish in the order drawn.
		const { mark } = set.course;
		spread += ((parading && !raceRun && !lanes ? 1 : 0) - spread) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
		set.course.runners.forEach(({ g, legs, height }, i) => {
			let p = lanes?.[i] ?? 0;
			let running = false;
			if (raceRun) {
				const k = Math.min(1, Math.max(0, time - raceRun.start) / RACE);
				const own = Math.min(1, k / (0.78 + raceRun.rank[i] * 0.07));
				p = placed(raceRun.rank)[i] * own + 0.07 * Math.sin(k * 10 + i * 2.1) * Math.sin(own * Math.PI);
				running = k > 0 && own < 1;
			}
			const [x, z] = [(i - 1.5) * LANE, 2.6 - p * 5.4];
			g.position.set(x - x * spread, 0.71 + (running ? Math.abs(Math.sin(time * 13 + i)) * 0.05 : spot === 'course' ? 0 : Math.abs(Math.sin(time * 2 + i)) * 0.015 * calm), z + ((1.5 - i) * ROW - z) * spread);
			g.rotation.y = Math.PI - spread * TURN;
			legs.forEach((leg, n) => (leg.rotation.x = running ? Math.sin(time * 20 + n * Math.PI) * 0.7 : 0));
			// The one bet on stands a little taller, and its arrow follows it down the track.
			g.scale.setScalar(1.5 * (i === chosen ? 1.12 : 1));
			if (i === chosen) {
				mark.chosen.position.set(g.position.x, 0.716, g.position.z);
				mark.arrow.position.set(g.position.x, g.position.y + height * 1.12 + 0.06 + Math.sin(time * 5) * 0.04 * calm, g.position.z);
				mark.arrow.rotation.y = time * 2 * calm;
			}
			if (i === hinted) mark.hover.position.set(g.position.x, 0.714, g.position.z);
		});
		mark.chosen.visible = mark.arrow.visible = chosen !== null;
		mark.hover.visible = hinted !== null && hinted !== chosen && !raceRun;
		if (raceRun && time - raceRun.start >= RACE) {
			const { rank, done } = raceRun;
			lanes = placed(rank);
			raceRun = null;
			done();
		}

		set.signs.forEach((s, i) => s.material.color.setScalar(2.2 + Math.sin(time * 1.3 + i * 2.1) * 0.25 * calm));
	}

	return { spinTo, pull, race, lineUp: () => (lanes = null), parade: (on: boolean) => (parading = on), hint: (n: number | null) => (hinted = n), choose: (n: number | null) => (chosen = n), update };
}
