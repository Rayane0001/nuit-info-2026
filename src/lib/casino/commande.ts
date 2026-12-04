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

	/**
	 * The room asked for the mouse. A browser may refuse (no click or key it accepts behind the request: Échap is none),
	 * so until it hands the mouse over the page stands in for it: no cursor, the view follows the mouse, the next key or click asks again.
	 */
	let wanted = false;
	/** This browser refused on a real click: the room stops asking by itself. */
	let blocked = false;
	let sure = false;
	const soft = () => wanted && !locked();
	function show() {
		document.documentElement.classList.toggle('souris-prise', soft());
		on.lock(locked() || wanted);
	}
	function failed() {
		if (!sure || locked()) return;
		blocked = true;
		wanted = false;
		show();
	}
	/** Raw movement first (no system acceleration), plain if the platform has none. */
	function request(gesture: boolean) {
		sure = gesture;
		const ask = (options?: object) => (canvas.requestPointerLock as (o?: object) => Promise<void> | undefined).call(canvas, options);
		try {
			ask({ unadjustedMovement: true })?.catch((e: DOMException) => (e.name === 'NotSupportedError' ? ask()?.catch(failed) : failed()));
		} catch {
			// Older engines throw instead of rejecting when they refuse.
			failed();
		}
	}

	function keydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (typing(e.target)) {
			// Échap leaves the table from the stake field too: what was typed there is already taken.
			if (e.code !== 'Escape') return;
			(e.target as HTMLElement).blur();
		}
		// Échap is how a visitor asks for the cursor back; any other key is a gesture a browser accepts.
		if (soft()) {
			if (e.code === 'Escape') {
				wanted = false;
				show();
			} else request(false);
		}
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
		if (!e.repeat && e.code !== 'Escape') on.gesture();
	}
	const keyup = (e: KeyboardEvent) => held.delete(e.code.startsWith('Shift') ? 'Shift' : e.code);
	const blur = () => held.clear();

	function pointerdown(e: PointerEvent) {
		dragged = false;
		// A taken mouse looks around just by moving. A free cursor is on its way to a button: it turns the view only when dragged, as a finger does.
		if (locked() || soft() || e.button > 0) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
		canvas.setPointerCapture(e.pointerId);
	}
	function pointermove(e: PointerEvent) {
		if (locked()) {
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
	const softmove = (e: PointerEvent) => {
		if (!soft() || e.pointerType !== 'mouse') return;
		lookX += within(e.movementX) * MOUSE;
		lookY += within(e.movementY) * MOUSE;
	};
	/** With no cursor to see, a mouse click must not land on whatever button lies under it: it only asks for the mouse again. */
	const softclick = (e: MouseEvent) => {
		if (!soft() || !e.detail) return;
		e.preventDefault();
		e.stopPropagation();
		request(true);
	};
	const lockchange = () => {
		// Let go, by Échap or by the page at a table: the mouse is no longer asked for.
		if (locked()) blocked = false;
		else wanted = false;
		show();
	};

	window.addEventListener('keydown', keydown);
	window.addEventListener('keyup', keyup);
	window.addEventListener('blur', blur);
	canvas.addEventListener('pointerdown', pointerdown);
	canvas.addEventListener('pointermove', pointermove);
	canvas.addEventListener('pointerup', pointerup);
	canvas.addEventListener('pointercancel', pointerup);
	document.addEventListener('pointerlockchange', lockchange);
	document.addEventListener('pointerlockerror', failed);
	document.addEventListener('pointermove', softmove);
	document.addEventListener('click', softclick, true);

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
		 * `gesture`: asked by a click on the room itself, which no browser that lends its mouse refuses.
		 */
		lock(gesture = false) {
			if (locked()) return;
			if (gesture || !blocked) wanted = true;
			show();
			request(gesture);
		},
		unlock() {
			if (!wanted && !locked()) return;
			wanted = false;
			show();
			if (locked()) document.exitPointerLock();
		},
		dispose() {
			window.removeEventListener('keydown', keydown);
			window.removeEventListener('keyup', keyup);
			window.removeEventListener('blur', blur);
			canvas.removeEventListener('pointerdown', pointerdown);
			canvas.removeEventListener('pointermove', pointermove);
			canvas.removeEventListener('pointerup', pointerup);
			canvas.removeEventListener('pointercancel', pointerup);
			document.removeEventListener('pointerlockchange', lockchange);
			document.removeEventListener('pointerlockerror', failed);
			document.removeEventListener('pointermove', softmove);
			document.removeEventListener('click', softclick, true);
			document.documentElement.classList.remove('souris-prise');
		}
	};
}
