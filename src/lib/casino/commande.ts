import type { Intent } from './plan.ts';

/** What the visitor asks for this frame: where to walk, and how far the view turned (radians, right and down positive). */
export type Ordre = Intent & { lookX: number; lookY: number };
type Signals = {
	use(): void;
	view(): void;
	leave(): void;
	lock(locked: boolean): void;
	/** A key was pressed for the room: the one moment a browser lets the mouse be taken again. */
	gesture(): void;
};

/** Physical keys, so the same four are ZQSD on a French keyboard and WASD on an English one. */
const LETTERS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const MOUSE = 0.0022;
const DRAG = 0.005;
/** Some browsers report one huge jump when the pointer is taken or the window regains focus. */
const JUMP = 140;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const within = (v: number) => Math.max(-JUMP, Math.min(JUMP, v));

/** Keyboard, mouse and touch for walking the room. The page's buttons keep their own keys: arrows only steer from the room itself. */
export function createCommande(canvas: HTMLCanvasElement, on: Signals) {
	const held = new Set<string>();
	let lookX = 0;
	let lookY = 0;
	let drag: { id: number; x: number; y: number; far: number } | null = null;
	/** The last press on the room turned the view: the click that follows is not a click on a table. */
	let dragged = false;
	const locked = () => document.pointerLockElement === canvas;
	const inRoom = (t: EventTarget | null) => t === canvas || t === document.body || t === document.documentElement;

	function keydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
		const arrow = e.code.startsWith('Arrow');
		if (LETTERS.has(e.code) || (arrow && inRoom(e.target))) {
			held.add(e.code);
			// Arrows would scroll the page under the room.
			if (arrow) e.preventDefault();
		} else if (e.code.startsWith('Shift')) return void held.add('Shift');
		else if (e.repeat) return;
		else if (e.code === 'KeyE') on.use();
		else if (e.code === 'KeyV') on.view();
		else if (e.code === 'Escape') on.leave();
		else return;
		if (!e.repeat) on.gesture();
	}
	const keyup = (e: KeyboardEvent) => held.delete(e.code.startsWith('Shift') ? 'Shift' : e.code);
	const blur = () => held.clear();

	function pointerdown(e: PointerEvent) {
		dragged = false;
		// A mouse looks around just by moving: only a finger or a pen has to drag.
		if (locked() || e.pointerType === 'mouse') return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
		canvas.setPointerCapture(e.pointerId);
	}
	function pointermove(e: PointerEvent) {
		if (locked() || e.pointerType === 'mouse') {
			lookX += within(e.movementX) * MOUSE;
			lookY += within(e.movementY) * MOUSE;
		} else if (drag?.id === e.pointerId) {
			const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
			lookX += dx * DRAG;
			lookY += dy * DRAG;
			drag.far += Math.abs(dx) + Math.abs(dy);
			drag.x = e.clientX;
			drag.y = e.clientY;
		}
	}
	function pointerup(e: PointerEvent) {
		if (drag?.id !== e.pointerId) return;
		dragged = drag.far > 8;
		drag = null;
	}
	const lockchange = () => on.lock(locked());

	window.addEventListener('keydown', keydown);
	window.addEventListener('keyup', keyup);
	window.addEventListener('blur', blur);
	canvas.addEventListener('pointerdown', pointerdown);
	canvas.addEventListener('pointermove', pointermove);
	canvas.addEventListener('pointerup', pointerup);
	canvas.addEventListener('pointercancel', pointerup);
	document.addEventListener('pointerlockchange', lockchange);

	const key = (code: string) => Number(held.has(code));
	return {
		/** This frame's order; the view turn is handed over once. */
		read(): Ordre {
			const ordre = {
				forward: Math.sign(key('KeyW') + key('ArrowUp')) - Math.sign(key('KeyS') + key('ArrowDown')),
				strafe: key('KeyD') - key('KeyA'),
				turn: key('ArrowRight') - key('ArrowLeft'),
				run: held.has('Shift'),
				lookX,
				lookY
			};
			lookX = lookY = 0;
			return ordre;
		},
		get locked() {
			return locked();
		},
		get dragged() {
			return dragged;
		},
		/**
		 * Takes the mouse, so looking around needs no button and never hits the edge of the screen.
		 * Raw movement first (no system acceleration), plain if the platform has none. A browser refuses
		 * outside a click or a key press, and for a moment after Échap: moving the mouse still turns the view.
		 */
		lock() {
			if (locked()) return;
			const ask = (options?: object) => (canvas.requestPointerLock as (o?: object) => Promise<void> | undefined).call(canvas, options);
			const refused = () => {};
			try {
				ask({ unadjustedMovement: true })?.catch((e: DOMException) => (e.name === 'NotSupportedError' ? ask()?.catch(refused) : refused()));
			} catch {
				// Older engines throw instead of rejecting when they refuse.
			}
		},
		unlock: () => locked() && document.exitPointerLock(),
		dispose() {
			window.removeEventListener('keydown', keydown);
			window.removeEventListener('keyup', keyup);
			window.removeEventListener('blur', blur);
			canvas.removeEventListener('pointerdown', pointerdown);
			canvas.removeEventListener('pointermove', pointermove);
			canvas.removeEventListener('pointerup', pointerup);
			canvas.removeEventListener('pointercancel', pointerup);
			document.removeEventListener('pointerlockchange', lockchange);
		}
	};
}
