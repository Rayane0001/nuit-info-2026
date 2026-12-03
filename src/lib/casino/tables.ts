import type { decor } from './decor.ts';
import { pocketAngle } from './decor.ts';
import type { Spot } from './plan.ts';

const SPIN = 3.6;
const RACE = 4.2;
const ease = (k: number) => 1 - Math.pow(1 - k, 4);

/** The three tables' own motion. None of it decides anything: each shows a result the rules already fixed. */
export function createTables(set: ReturnType<typeof decor>, reduced: boolean) {
	let spin: { start: number; year: number; done: () => void } | null = null;
	let ballRest = 0;
	let lit = 0;
	let faces: (boolean | null)[] = [null, null, null];
	const bump = [0, 0, 0];
	let leverAt = -1;
	let reelRun: { stops: number[]; spins: boolean[]; stopped: boolean[]; outcome: (boolean | null)[]; done: () => void } | null = null;
	/** Where each runner stands on the track (0 start, 1 finish) while the visitor is at the race. */
	let lanes: number[] | null = null;
	let raceRun: { start: number; rank: number[]; done: () => void } | null = null;
	let time = 0;

	/** The ball is not random: it circles, slows, and settles in the pocket of the true year. */
	function spinTo(year: number): Promise<void> {
		set.roulette.light(null);
		if (reduced) {
			ballRest = pocketAngle(year);
			set.roulette.light(year);
			return Promise.resolve();
		}
		return new Promise((done) => (spin = { start: time, year, done }));
	}

	/** Reels stop left to right. `null` lands a card face down; a boolean shows whether it was a true accident. Held reels do not spin. */
	function pull(outcome: (boolean | null)[], held: boolean[] = []): Promise<void> {
		if (reduced) {
			faces = [...outcome];
			return Promise.resolve();
		}
		leverAt = time;
		const reveal = outcome[0] !== null;
		const stops = outcome.map((_, i) => time + (reveal ? 1 + i * 0.6 : 0.7 + i * 0.25));
		return new Promise((done) => (reelRun = { stops, spins: outcome.map((_, i) => !held[i]), stopped: outcome.map(() => false), outcome, done }));
	}

	const placed = (rank: number[]) => rank.map((r) => 1 - r * 0.07);
	/** `rank[i]` is where lane i finishes (0 first): the order is the dates', the race only shows it. */
	function race(rank: number[]): Promise<void> {
		if (reduced) {
			lanes = placed(rank);
			return Promise.resolve();
		}
		return new Promise((done) => (raceRun = { start: time, rank, done }));
	}

	function update(dt: number, spot: Spot, shake: number) {
		time += dt;
		const calm = reduced ? 0 : 1;

		// Roulette: the wheel always turns a little; a spin eases the ball into the true pocket.
		const { wheel, ball, radius } = set.roulette;
		wheel.rotation.y -= dt * 0.35 * calm;
		let rel = 0;
		let r = radius;
		let y = 1.07;
		if (spin) {
			const k = Math.min(1, (time - spin.start) / SPIN);
			rel = (1 - ease(k)) * Math.PI * 2 * 7;
			r = radius + (1 - ease(Math.min(1, k * 1.25))) * 0.26;
			y = 1.07 + Math.abs(Math.sin(k * Math.PI * 6)) * 0.07 * (1 - k);
			ballRest = pocketAngle(spin.year);
			if (k === 1) {
				set.roulette.light(spin.year);
				spin.done();
				spin = null;
			}
		}
		const a = ballRest - wheel.rotation.y + rel;
		ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
		set.roulette.rim.scale.setScalar(1 + shake * 0.25);
		const step = Math.floor(time * (spin ? 8 : 2.5) * calm);
		if (step !== lit) set.roulette.chase((lit = step));

		// Slot machine: a spinning reel slides its hidden card through the window; each stop pops.
		if (reelRun) {
			const run = reelRun;
			run.stops.forEach((at, i) => {
				if (run.stopped[i] || time < at) return;
				run.stopped[i] = true;
				faces[i] = run.outcome[i];
				bump[i] = 1;
			});
			if (run.stopped.every(Boolean)) {
				reelRun = null;
				run.done();
			}
		}
		const pulled = time - leverAt;
		set.machine.arm.rotation.x = pulled < 0.45 ? Math.sin((pulled / 0.45) * Math.PI) * 1.1 : 0;
		set.machine.reels.forEach((show, i) => {
			const spinning = !!reelRun && reelRun.spins[i] && !reelRun.stopped[i];
			bump[i] = Math.max(0, bump[i] - dt * 4);
			show(spinning ? null : faces[i], spinning ? 1 - ((time * 5 + i * 0.3) % 1) * 2 : 0, 1 + bump[i] * 0.6 + (spinning ? 0 : Math.sin(time * 3 + i * 2) * 0.08 * calm));
		});

		// Race: at the table the runners wait on the line, then finish in the order history wrote; seen from elsewhere they warm up.
		set.course.runners.forEach((runner, i) => {
			let p = spot === 'course' ? (lanes?.[i] ?? 0) : (0.5 + 0.5 * Math.sin(time * (0.5 + i * 0.17) + i)) * 0.96 * calm;
			let hopping = spot !== 'course';
			if (raceRun) {
				const k = Math.min(1, (time - raceRun.start) / RACE);
				const own = Math.min(1, k / (0.8 + raceRun.rank[i] * 0.1));
				p = placed(raceRun.rank)[i] * own + 0.06 * Math.sin(k * 11 + i * 2.1) * Math.sin(own * Math.PI);
				hopping = own < 1;
			}
			runner.position.z = 2.6 - p * 5.4;
			runner.position.y = 0.88 + (hopping ? Math.abs(Math.sin(time * 14 + i)) * 0.07 * calm : 0);
		});
		if (raceRun && time - raceRun.start >= RACE) {
			const { rank, done } = raceRun;
			lanes = placed(rank);
			raceRun = null;
			done();
		}

		set.signs.forEach((s, i) => s.material.color.setScalar(2.2 + Math.sin(time * 1.3 + i * 2.1) * 0.25 * calm));
	}

	return { spinTo, pull, race, lineUp: () => (lanes = null), update };
}
