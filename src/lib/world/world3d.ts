import * as THREE from 'three';
import { createCommande } from '#lib/casino/commande.ts';
import { FRAME_UNITS, GHOST_UNITS, HAND_UNITS, drawFrame, drawGhost, drawHand } from '#lib/gallery-textures.ts';
import { BRASS, GOLD, INK, PAPER, VERMILION, block, createDecor, inked, matte } from './decor.ts';
import { SHOTS } from './film.ts';
import { beacon, createBurst, createDust, createGuide } from './guide.ts';
import { CORRIDOR_END, CORRIDOR_Z, DOORS, GAP_Z, HALL_X, HALL_Z, SPAWN, frameX, gapX, inCorridorZone, memoryX, memoryZ, move, reach, route, standFor, zoneOf, type Layout, type Reach, type Zone } from './plan.ts';
import { polish, pool } from './ornements.ts';
import { MEMORY_PX, drawMemory, type MemoryCard } from './textures.ts';
import { createVisiteur } from './visiteur.ts';
import { weld } from './weld.ts';

type Item = { id: string; year: number; title: string; kind: 'reussite' | 'nuit'; verdict?: boolean };
export type WorldState = {
	timeline: Item[];
	open: number[];
	current: { id: string; title: string; kind: 'reussite' | 'nuit' } | null;
	ink: number;
	lineOpen: boolean;
	/** The frames can be read: the inventory is over. */
	read: boolean;
	/** What the arrows on the floor lead to. */
	guide: 'gaps' | 'line' | 'memories' | null;
	memories: (MemoryCard & { id: string })[];
};
export type WorldEvents = {
	reach(r: Reach): void;
	use(r: NonNullable<Reach>): void;
	zone(zone: Zone): void;
	/** A window opens on 2046 (canvas pixels) while a memory is un-drawn there, then closes. */
	glance(box: { x: number; y: number; w: number; h: number } | null): void;
	/** V was pressed: the visitor asks for the other view. */
	view(): void;
};

const EASEL = 0x4a372a, SPEED = 3.6, FRAME_W = 1.4, FRAME_H = 1.87, FRAME_Y = 2.05;
const { lerp, clamp } = THREE.MathUtils;
const same = (a: Reach, b: Reach) => JSON.stringify(a) === JSON.stringify(b);

function canvasTex(w: number, h: number) {
	const t = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: w, height: h }));
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
}

/** The museum as one walkable world. The page owns every rule; this only draws the state it is given and reports where the pawn stands. */
export function createWorld(canvas: HTMLCanvasElement, opts: { reduced: boolean; on: WorldEvents }) {
	const coarse = matchMedia('(pointer: coarse)').matches;
	// A dense screen already smooths the edges: no multisampling on top of its extra pixels.
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
	let ratio = Math.min(devicePixelRatio || 1, 1.5), slow = 0;
	renderer.setPixelRatio(ratio);
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	// The hall never moves: its shadows are drawn once, and the pawn keeps its blob shadow.
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(INK);
	const fog = (scene.fog = new THREE.Fog(INK, 22, 34)), inkTint = new THREE.Color(INK), paperTint = new THREE.Color(PAPER);
	const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
	const { root, rope } = createDecor();
	weld(root, rope);
	root.traverse((o) => {
		if (o instanceof THREE.Mesh) o.receiveShadow = true;
		if (o instanceof THREE.DirectionalLight) o.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
	});
	scene.add(root);
	const mirror = polish(CORRIDOR_END + HALL_X, HALL_Z * 4, coarse ? 512 : 1024);
	// Under the plaques, the mats and the runner, clear of each by millimetres: nothing flickers against it.
	mirror.position.set((CORRIDOR_END - HALL_X) / 2, 0.006, HALL_Z);
	scene.add(mirror);

	const visiteur = createVisiteur(), pawn = visiteur.group;
	const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.38, 20), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.18, depthWrite: false }));
	shadow.rotation.x = -Math.PI / 2;
	scene.add(pawn, shadow);
	const who = { x: SPAWN[0], z: SPAWN[1], yaw: Math.PI };

	// The object carried over the pawn's head, with its ink running out underneath.
	const handTex = canvasTex(HAND_UNITS[0], HAND_UNITS[1]);
	const hand = new THREE.Group();
	hand.add(new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.65), new THREE.MeshBasicMaterial({ map: handTex })));
	const inkBar = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.06).translate(0.575, 0, 0), new THREE.MeshBasicMaterial({ color: INK }));
	inkBar.position.set(-0.575, -0.38, 0.001);
	hand.add(inkBar);
	scene.add(hand);
	let handKey = '';

	// The timeline: one frame per item, sliding along the north wall as the frise grows.
	type Frame = { group: THREE.Group; plate: THREE.Mesh; tex: THREE.CanvasTexture; key: string; x: number; flying: number; ok?: boolean };
	const frames = new Map<string, Frame>();
	const frameGeo = new THREE.PlaneGeometry(FRAME_W, FRAME_H), boxGeo = new THREE.BoxGeometry(FRAME_W + 0.28, FRAME_H + 0.28, 0.1);
	const frameAt = (item: Item, x: number, index: number) => {
		let f = frames.get(item.id);
		if (!f) {
			const tex = canvasTex(FRAME_UNITS[0] * 0.75, FRAME_UNITS[1] * 0.75);
			const group = new THREE.Group();
			const plate = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ map: tex }));
			plate.position.z = 0.055;
			// Its picture light washes the wall round it and pools on the marble below.
			const wash = pool(2.3, 2.7, 0.3);
			wash.rotation.x = 0;
			wash.position.set(0, 0.15, -0.04);
			const floorPool = pool(1.9, 1.5, 0.45);
			floorPool.position.set(0, -FRAME_Y + 0.02, 0.9);
			// Gilt frames, as a red room hangs them.
			group.add(wash, floorPool, inked(new THREE.Mesh(boxGeo, matte(BRASS))), plate, block(0.7, 0.05, 0.12, 0, FRAME_H / 2 + 0.24, 0.08, BRASS));
			scene.add(group);
			f = { group, plate, tex, key: '', x, flying: frames.size >= 2 && !opts.reduced ? 1 : 0 };
			if (f.flying) group.position.set(who.x, 2.2, who.z);
			else group.position.set(x, FRAME_Y, -HALL_Z + 0.06);
			frames.set(item.id, f);
		}
		f.x = x;
		f.ok = item.verdict;
		f.plate.userData = { kind: 'frame', index };
		const key = `${item.year}|${item.title}|${item.verdict}|${fontsReady}`;
		if (key !== f.key) {
			f.key = key;
			const g = (f.tex.image as HTMLCanvasElement).getContext('2d')!;
			g.setTransform(1, 0, 0, 1, 0, 0);
			drawFrame(f.tex.image as HTMLCanvasElement, item);
			f.tex.needsUpdate = true;
			f.group.rotation.z = item.verdict === false ? 0.07 : 0;
		}
	};

	const guide = createGuide(), portes = createGuide(GOLD), burst = createBurst(), dust = createDust(), marks: THREE.Mesh[] = [];
	let shake = 0;
	scene.add(guide.arrows, portes.arrows, burst.bits, dust.motes);
	for (const d of DOORS) {
		const mark = beacon(BRASS);
		mark.position.set(-HALL_X + 0.6, 2.35, d.z);
		marks.push(mark);
		scene.add(mark);
	}
	// Open gaps: a dashed vermilion slot on the wall and a ring on the floor where to stand.
	const ghostTex = canvasTex(GHOST_UNITS[0] / 2, GHOST_UNITS[1] / 2);
	const slots = Array.from({ length: 3 }, () => {
		const group = new THREE.Group();
		const dash = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.8, FRAME_H)), new THREE.LineDashedMaterial({ color: PAPER, dashSize: 0.08, gapSize: 0.05 }));
		dash.computeLineDistances();
		const ghost = new THREE.Mesh(new THREE.PlaneGeometry(0.78, FRAME_H - 0.04), new THREE.MeshBasicMaterial({ map: ghostTex, transparent: true }));
		ghost.position.z = 0.01;
		const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.58, 40), new THREE.MeshBasicMaterial({ color: VERMILION }));
		ring.rotation.x = -Math.PI / 2;
		// The group hangs on the wall; the ring lies on the floor where the pawn stands to use the gap.
		ring.position.set(0, -FRAME_Y + 0.015, GAP_Z + 0.3 + HALL_Z - 0.06);
		const hit = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ visible: false }));
		hit.rotation.x = -Math.PI / 2;
		hit.position.copy(ring.position);
		const mark = beacon();
		mark.position.set(0, FRAME_H / 2 + 0.5, 0.2);
		marks.push(mark);
		group.add(dash, ghost, ring, hit, mark);
		group.visible = false;
		scene.add(group);
		return { group, ghost, ring, hit, gap: 0 };
	});

	// The memories of 2046 along the corridor, each under its own lamp.
	type Easel = { g: THREE.Group; tex: THREE.CanvasTexture; key: string; lamp: THREE.Mesh; chips: THREE.Group; plate: THREE.Mesh; glow: THREE.Mesh; mark: THREE.Mesh; due: number };
	const memories = new Map<string, Easel>();
	// The window onto 2046: a second camera in front of the memory being lost, drawn in a corner of the picture.
	const cam2 = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 30), fade = createBurst();
	scene.add(fade.bits);
	let lucarne: { e: Easel; until: number } | null = null;
	const box = () => {
		const W = canvas.clientWidth, H = canvas.clientHeight, w = Math.min(340, W * 0.44), h = w * 0.75;
		return { x: W - w - 16, y: W < H ? H * 0.54 : 64, w, h };
	};
	const chipGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20);
	const ensureMemory = (m: WorldState['memories'][number], i: number) => {
		let e = memories.get(m.id);
		if (!e) {
			// Turned towards the visitor coming from 2026, so each cartel reads as they walk up the corridor.
			const z = memoryZ(m.wall), face = z < 0 ? -0.6 : Math.PI + 0.6, inward = -Math.sign(z);
			const tex = canvasTex(MEMORY_PX[0], MEMORY_PX[1]);
			const g = new THREE.Group();
			const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshBasicMaterial({ map: tex }));
			plate.position.z = 0.05;
			plate.userData = { kind: 'memory', id: m.id };
			const mark = beacon();
			mark.position.set(0, 1.55, 0.1);
			marks.push(mark);
			const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1cf }));
			lamp.position.set(0, 1.12, 0.25);
			const chips = new THREE.Group();
			chips.position.set(0, -1.02, 0.25);
			// Each memory stands on a wooden easel, so it reads as a picture and not as a piece of wall.
			const rear = block(0.06, 2.68, 0.06, 0, -0.52, -0.27, EASEL);
			rear.rotation.x = 0.14;
			g.add(inked(new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.72, 0.08), matte(INK))), plate, lamp, mark, block(0.06, 2.9, 0.06, -0.52, -0.4, -0.08, EASEL), block(0.06, 2.9, 0.06, 0.52, -0.4, -0.08, EASEL), rear, block(1.3, 0.06, 0.2, 0, -0.9, 0.1, EASEL), chips);
			g.position.set(memoryX(i), 1.85, z + inward * 0.45);
			g.rotation.y = face;
			const glow = pool(1.8, 1.8, 0.5);
			glow.position.set(memoryX(i), 0.02, z + inward * 0.9);
			scene.add(g, glow);
			e = { g, tex, key: '', lamp, chips, plate, glow, mark, due: 0 };
			memories.set(m.id, e);
		}
		const key = `${m.alive}|${m.jetons}|${fontsReady}`;
		if (key === e.key) return;
		// A memory lost to a wrong date is un-drawn under the visitor's eyes: the window opens on it, and the ink leaves a moment later.
		if (!e.due && e.key.startsWith('true') && !m.alive && !opts.reduced && !lucarne && !inCorridorZone(who.x)) {
			e.due = performance.now() + 650;
			lucarne = { e, until: e.due + 1700 };
			const a = e.g.rotation.y;
			cam2.position.set(e.g.position.x + Math.sin(a) * 3, 1.95, e.g.position.z + Math.cos(a) * 3);
			cam2.lookAt(e.g.position.x, 1.75, e.g.position.z);
			return opts.on.glance(box());
		}
		if (e.due > 0) return;
		e.due = 0;
		e.key = key;
		drawMemory(e.tex.image as HTMLCanvasElement, m);
		e.tex.needsUpdate = true;
		(e.lamp.material as THREE.MeshBasicMaterial).color.setHex(m.alive ? 0xfff1cf : 0x3a3630);
		e.glow.visible = m.alive;
		e.chips.clear();
		for (let k = 0; k < m.jetons; k++) {
			const chip = new THREE.Mesh(chipGeo, matte(VERMILION));
			chip.position.set((k - (m.jetons - 1) / 2) * 0.26, 0, 0);
			e.chips.add(chip);
		}
	};

	let fontsReady = false;
	let state: WorldState | null = null;
	let layout: Layout = { count: 2, open: [], lineOpen: false, read: false, memories: [] };
	function update(s: WorldState) {
		state = s;
		layout = { count: s.timeline.length, open: s.open, lineOpen: s.lineOpen, read: s.read, memories: s.memories.map((m) => ({ id: m.id, wall: m.wall, alive: m.alive })) };
		const ids = new Set(s.timeline.map((t) => t.id));
		for (const [id, f] of frames) if (!ids.has(id)) (scene.remove(f.group), f.tex.dispose(), frames.delete(id));
		s.timeline.forEach((item, i) => frameAt(item, frameX(i, s.timeline.length), i));
		slots.forEach((sl, k) => {
			const g = s.open[k];
			sl.group.visible = g !== undefined;
			if (g === undefined) return;
			sl.gap = g;
			sl.hit.userData = { kind: 'gap', gap: g };
			sl.group.position.set(gapX(g, s.timeline.length), FRAME_Y, -HALL_Z + 0.06);
		});
		const hk = s.current ? `${s.current.id}|${fontsReady}` : '';
		if (s.current && hk !== handKey) {
			handKey = hk;
			drawHand(handTex.image as HTMLCanvasElement, s.current);
			drawGhost(ghostTex.image as HTMLCanvasElement, s.current);
			handTex.needsUpdate = ghostTex.needsUpdate = true;
		}
		rope.visible = !s.lineOpen;
		s.memories.forEach(ensureMemory);
		for (const m of s.memories) memories.get(m.id)!.mark.visible = m.alive && s.guide === 'memories';
	}
	document.fonts?.ready.then(() => ((fontsReady = true), state && update(state)));

	// Walking: keys and the thumb stick push the pawn relative to the screen; a tap walks it there by itself.
	const stick = { x: 0, y: 0 };
	let legs: [number, number][] = [], useOnArrival: NonNullable<Reach> | null = null;
	let here: Reach = null, zone: Zone = 'hall';
	const commande = createCommande(canvas, { use: () => here && opts.on.use(here), view: () => opts.on.view(), leave() {}, lock() {}, gesture() {} });
	const walkTo = (x: number, z: number, then: NonNullable<Reach> | null = null) => ((legs = route(who.x, who.z, x, z)), (useOnArrival = then));
	const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
	function click(e: MouseEvent) {
		if (commande.dragged || !state) return;
		const box = canvas.getBoundingClientRect();
		ndc.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
		raycaster.setFromCamera(ndc, camera);
		const hit = raycaster.intersectObjects(scene.children, true).find((h) => h.object.userData.kind || h.object.name === 'floor');
		if (!hit) return;
		const r = hit.object.userData.kind ? (hit.object.userData as NonNullable<Reach>) : null;
		if (r && (r.kind !== 'memory' || layout.memories.find((m) => m.id === r.id)?.alive)) {
			if (same(r, here)) return opts.on.use(r);
			return walkTo(...standFor(r, layout), r);
		}
		walkTo(hit.point.x, hit.point.z);
	}
	canvas.addEventListener('click', click);

	// Through the visitor's eyes: 0 the view from behind, 1 from the head; `pitch` looks up and down there.
	let eye = false, view = 0, pitch = 0, wide0 = 50;
	const resize = () => {
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		wide0 = camera.aspect < 1 ? 62 : 50;
		camera.fov = lerp(wide0, 72, view);
		camera.updateProjectionMatrix();
	};
	const ro = new ResizeObserver(resize);
	ro.observe(canvas);
	resize();

	// The opening shot: the whole hall from high above the entrance, then down behind the visitor.
	let intro = opts.reduced ? 0 : 1;
	// The trailer's shot being filmed, and how many seconds into it.
	let shot: { i: number; t: number } | null = null;
	let heading = 0, facing = 0, offer: number | null = null, deep = 0, raf = 0, paused = false, warm = false, last = performance.now();
	const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		// One frame is drawn even while paused, so the shaders compile behind the trailer.
		if (paused && warm) return;
		// A machine that cannot hold 45 frames a second gives up the polished floor, then pixels, rather than stutter.
		slow = warm && dt > 1 / 45 ? slow + 1 : Math.max(0, slow - 1);
		if (slow > 40 && (mirror.visible || ratio > 0.75)) (mirror.visible ? (mirror.visible = false) : (renderer.setPixelRatio((ratio -= 0.25)), resize()), (slow = 0));
		warm = true;
		const o = commande.read();
		// While the trailer is being filmed nobody walks or turns the view.
		const up = shot ? 0 : o.forward + stick.y, side = shot ? 0 : o.strafe + stick.x;
		const push = Math.hypot(up, side);
		// The visitor turns the view: a dragged mouse or finger (the shared commande only reports drags), or ← →. « Forward » is always up the screen.
		const turn = shot ? 0 : o.lookX + o.turn * 1.9 * dt;
		heading -= turn;
		// Entering the doors' side or the corridor offers its natural view, but only while no key is held: the ground never turns under a stride. Turning the view by hand declines the offer.
		const nowFacing = inCorridorZone(who.x) ? -1 : who.x < -HALL_X + (facing === 1 ? 6.5 : 4.5) ? 1 : 0;
		if (nowFacing !== facing) offer = (facing = nowFacing) * (Math.PI / 2);
		if (turn || eye) offer = null;
		pitch = eye && !shot ? clamp(pitch + o.lookY, -0.5, 0.5) : 0;
		if (Math.abs(view - Number(eye)) > 0.001) ((view = opts.reduced ? Number(eye) : lerp(view, Number(eye), Math.min(1, dt * 4))), resize());
		if (offer !== null && push <= 0.05) {
			const gap = Math.atan2(Math.sin(offer - heading), Math.cos(offer - heading));
			heading += gap * (opts.reduced ? 1 : Math.min(1, dt * 3));
			if (Math.abs(gap) < 0.01) offer = null;
		}
		const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx, cx = fx, cz = fz;
		let dx = 0, dz = 0, moved = 0;
		if (push > 0.05) {
			intro = 0;
			legs = [];
			useOnArrival = null;
			const k = (SPEED * (o.run ? 1.6 : 1) * dt) / Math.max(1, push);
			dx = (fx * up + rx * side) * k;
			dz = (fz * up + rz * side) * k;
		} else if (legs.length) {
			const [tx, tz] = legs[0], d = Math.hypot(tx - who.x, tz - who.z), k = Math.min(d, SPEED * dt);
			if (d < 0.05) legs.shift();
			else ((dx = ((tx - who.x) / d) * k), (dz = ((tz - who.z) / d) * k));
		}
		if (dx || dz) {
			const [nx, nz] = move(who.x, who.z, dx, dz, layout.lineOpen);
			if (nx === who.x && nz === who.z) legs = [];
			who.yaw = Math.atan2(nx - who.x, nz - who.z);
			moved = Math.hypot(nx - who.x, nz - who.z);
			[who.x, who.z] = [nx, nz];
		}
		pawn.position.set(who.x, 0, who.z);
		pawn.rotation.y = lerp(pawn.rotation.y, pawn.rotation.y + Math.atan2(Math.sin(who.yaw - pawn.rotation.y), Math.cos(who.yaw - pawn.rotation.y)), Math.min(1, dt * 12));
		shadow.position.set(who.x, 0.01, who.z);

		const r = reach(who.x, who.z, layout);
		if (!same(r, here)) ((here = r), opts.on.reach(r));
		if (!legs.length && useOnArrival) {
			const target = useOnArrival;
			useOnArrival = null;
			if (same(r, target)) opts.on.use(target);
		}
		if (zoneOf(who.x) !== zone) opts.on.zone((zone = zoneOf(who.x)));

		// Between the corridor's tall walls the camera comes down and closer, to walk among the easels.
		deep = lerp(deep, inCorridorZone(who.x) ? 1 : 0, opts.reduced ? 1 : Math.min(1, dt * 3));
		const tall = camera.aspect < 1, back = lerp(lerp(tall ? 6.4 : 6.6, 5.6, deep), 0, view), high = lerp(lerp(tall ? 5.4 : 5, 3.9, deep), 1.62, view);
		// The camera stays inside the building: it slides along a wall rather than look at its back.
		// …and in the corridor it keeps near the axis, so no easel stands between it and the visitor.
		const inCorridor = inCorridorZone(who.x), wide = lerp(0.9, CORRIDOR_Z, view);
		// 2046 fades to blank paper: the fewer memories are left, the nearer the white comes down the corridor.
		const film = shot && SHOTS[shot.i], white = film ? Boolean(film.white) : inCorridor;
		const haze = opts.reduced || film ? 1 : Math.min(1, dt * 2), alive = layout.memories.filter((m) => m.alive).length;
		fog.far = lerp(fog.far, film ? (film.white ?? 34) : inCorridor ? 10 + alive * 4 : 34, haze);
		fog.near = fog.far * (white ? 0.4 : 0.65);
		fog.color.lerp(white ? paperTint : inkTint, haze);
		tmp.set(
			clamp(who.x - cx * back, -HALL_X + 0.35, inCorridor ? CORRIDOR_END - 0.35 : HALL_X - 0.35),
			high,
			inCorridor ? clamp(who.z - cz * back, -wide, wide) : clamp(who.z - cz * back, -HALL_Z + 0.35, HALL_Z * 3 - 0.35)
		);
		const ease = opts.reduced ? 1 : Math.min(1, dt * (intro > 0 ? 1.4 : lerp(4, 30, view)));
		intro = Math.max(0, intro - dt / 2.5);
		if (film) {
			const k = Math.min(1, (shot!.t += dt) / film.s), lost = state?.memories[3];
			camPos.set(...film.from[0]).lerp(tmp.set(...film.to[0]), k);
			camLook.set(...film.from[1]).lerp(tmp.set(...film.to[1]), k);
			// One memory is un-drawn for the camera; its ink comes back when the film ends (the empty key has it drawn again).
			if (lost && film.erase && shot!.t >= film.erase && shot!.t - dt < film.erase) {
				const e = memories.get(lost.id)!;
				fade.fire(e.g.position.x, 1.8, e.g.position.z, false);
				drawMemory(e.tex.image as HTMLCanvasElement, { ...lost, alive: false });
				e.tex.needsUpdate = true;
				e.key = '';
			}
		} else {
			camPos.lerp(tmp, ease);
			camLook.lerp(tmp.set(who.x + cx * 2.2, lerp(1.3, 1.62 - pitch * 2.2, view), who.z + cz * 2.2), ease);
		}
		camera.position.copy(camPos);
		// A wrong frame jolts the picture as it hits the wall.
		if ((shake = Math.max(0, shake - dt * 3)) > 0) camera.position.y += Math.sin(now / 18) * 0.09 * shake;
		camera.lookAt(camLook);

		const carrying = Boolean(state?.current) && !inCorridorZone(who.x);
		visiteur.pose(moved, carrying, dt, now);
		pawn.visible = shadow.visible = view < 0.8;
		hand.visible = carrying;
		if (carrying) {
			// Seen from the head, the object is held out low in front instead of overhead.
			hand.position.set(who.x + cx * 0.95 * view, lerp(2.45, 1.14, view) + Math.sin(now / 400) * 0.03, who.z + cz * 0.95 * view);
			hand.scale.setScalar(lerp(1, 0.3, view));
			hand.quaternion.copy(camera.quaternion);
			inkBar.scale.x = Math.max(0.001, state!.ink);
			(inkBar.material as THREE.MeshBasicMaterial).color.setHex(state!.ink < 0.3 ? VERMILION : INK);
		}
		for (const f of frames.values()) {
			const k = opts.reduced ? 1 : Math.min(1, dt * (f.flying ? 4 : 8));
			f.group.position.x = lerp(f.group.position.x, f.x, k);
			f.group.position.y = lerp(f.group.position.y, FRAME_Y, k);
			f.group.position.z = lerp(f.group.position.z, -HALL_Z + 0.06, k);
			if (f.flying && Math.abs(f.group.position.z + HALL_Z) < 0.25) {
				f.flying = 0;
				if (f.ok === false) shake = 1;
				else burst.fire(f.group.position.x, FRAME_Y, -HALL_Z + 0.2, true);
			}
		}
		burst.step(dt);
		if (!opts.reduced) dust.step(now);
		for (const mk of marks) ((mk.position.y = (mk.userData.y ??= mk.position.y) + Math.sin(now / 260) * 0.08), (mk.rotation.y = now / 700));
		const targets: [number, number][] = state?.guide === 'gaps' ? layout.open.map((gap) => standFor({ kind: 'gap', gap }, layout)) : state?.guide === 'line' ? [[HALL_X + 2.5, 0]] : [];
		guide.trace(who.x, who.z, targets.filter(([tx, tz]) => Math.hypot(tx - who.x, tz - who.z) > 1.2), now);
		// The other rooms are offered from the first step, in gold beside the vermilion of what the visit asks. Not in the trailer's shots.
		portes.trace(who.x, who.z, shot || Math.hypot(2.4 - HALL_X - who.x, who.z) < 1.2 ? [] : [[2.4 - HALL_X, 0]], now);
		for (const sl of slots) {
			const on = sl.group.visible && here?.kind === 'gap' && here.gap === sl.gap;
			sl.ghost.visible = on;
			sl.ring.scale.setScalar(on ? 1.15 + Math.sin(now / 160) * 0.05 : 1);
		}
		if (lucarne && lucarne.e.due > 0 && now >= lucarne.e.due) {
			lucarne.e.due = -1;
			fade.fire(lucarne.e.g.position.x, 1.8, lucarne.e.g.position.z, false);
			if (state) update(state);
		}
		fade.step(dt);
		renderer.render(scene, camera);
		if (lucarne) {
			const b = box(), H = canvas.clientHeight;
			renderer.setScissorTest(true);
			renderer.setViewport(b.x, H - b.y - b.h, b.w, b.h);
			renderer.setScissor(b.x, H - b.y - b.h, b.w, b.h);
			renderer.render(scene, cam2);
			renderer.setScissorTest(false);
			renderer.setViewport(0, 0, canvas.clientWidth, H);
			if (now > lucarne.until) ((lucarne = null), opts.on.glance(null));
		}
	}
	camPos.set(who.x, 5, who.z + 6.6);
	camLook.set(who.x, 1.3, who.z - 2.2);
	// Kept under the top of the walls, so the opening shot never shows the void over them.
	if (intro) (camPos.set(-2, 8, 14.5), camLook.set(3, canvas.clientWidth < canvas.clientHeight ? -3.5 : -0.5, -2));
	raf = requestAnimationFrame(frame);

	return {
		update,
		/** The thumb stick: strafe right and forward, −1 to 1. */
		steer: (x: number, y: number) => ((stick.x = x), (stick.y = y)),
		/** The guided visit: walk the pawn to what it should use next. */
		walkTo: (r: NonNullable<Reach>) => walkTo(...standFor(r, layout), r),
		walkToPoint: (x: number, z: number) => walkTo(x, z),
		respawn: () => (([who.x, who.z] = SPAWN), (legs = []), (useOnArrival = null)),
		setPaused: (p: boolean) => ((paused = p), (last = performance.now())),
		/** Through the visitor's eyes, or from behind them. */
		eye: (on: boolean) => (eye = on),
		/** Films shot `i` of the trailer; `null` hands the camera back, which then comes down behind the visitor. */
		film(i: number | null) {
			if (i === (shot?.i ?? null)) return;
			if (i === null) intro = opts.reduced ? 0 : 1;
			shot = i === null ? null : { i, t: 0 };
			if (i === null && state) update(state);
		},
		dispose() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			canvas.removeEventListener('click', click);
			commande.dispose();
			scene.traverse((o) => {
				if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
					o.geometry.dispose();
					for (const m of [o.material].flat()) ((m as THREE.MeshBasicMaterial).map?.dispose(), m.dispose());
				}
			});
			mirror.dispose();
			renderer.dispose();
		}
	};
}
export type World = ReturnType<typeof createWorld>;
