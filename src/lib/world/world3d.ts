import * as THREE from 'three';
import { createCommande } from '#lib/casino/commande.ts';
import { FRAME_UNITS, GHOST_UNITS, HAND_UNITS, drawFrame, drawGhost, drawHand } from '#lib/gallery-textures.ts';
import { BRASS, INK, PAPER, VERMILION, block, createDecor, inked, matte } from './decor.ts';
import { GAP_Z, HALL_X, HALL_Z, SPAWN, frameX, gapX, inCorridorZone, memoryX, memoryZ, move, reach, route, standFor, type Layout, type Reach } from './plan.ts';
import { pool } from './ornements.ts';
import { MEMORY_PX, drawMemory, type MemoryCard } from './textures.ts';

type Item = { id: string; year: number; title: string; kind: 'reussite' | 'nuit'; verdict?: boolean };
export type WorldState = {
	timeline: Item[];
	open: number[];
	current: { id: string; title: string; kind: 'reussite' | 'nuit' } | null;
	ink: number;
	lineOpen: boolean;
	memories: (MemoryCard & { id: string })[];
};
export type WorldEvents = { reach(r: Reach): void; use(r: NonNullable<Reach>): void; zone(corridor: boolean): void };

const SPEED = 3.6, FRAME_W = 1.4, FRAME_H = 1.87, FRAME_Y = 2.05;
const lerp = THREE.MathUtils.lerp;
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
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	// The hall never moves: its shadows are drawn once, and the pawn keeps its blob shadow.
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(INK);
	scene.fog = new THREE.Fog(INK, 22, 34);
	const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
	const { root, rope } = createDecor();
	root.traverse((o) => {
		if (o instanceof THREE.Mesh) o.receiveShadow = true;
		if (o instanceof THREE.DirectionalLight) o.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
	});
	scene.add(root);

	// The visitor: a paper pawn wearing the museum's red pastille.
	const pawn = new THREE.Group();
	// The visitor stays clean paper: no hatching on the one thing the eye follows.
	const skin = new THREE.MeshLambertMaterial({ color: PAPER });
	const body = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.5, 6, 16), skin));
	body.position.y = 0.55;
	const head = inked(new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 14), skin));
	head.position.y = 1.2;
	const pastille = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: VERMILION }));
	pastille.position.set(0, 0.7, 0.275);
	// A vermilion beret, tilted: the visitor is an artist of their own museum.
	const beret = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), matte(VERMILION));
	beret.scale.y = 0.42;
	beret.position.set(0.03, 1.36, -0.02);
	beret.rotation.z = -0.28;
	const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 6), matte(INK));
	stalk.position.y = 0.27;
	beret.add(stalk);
	pawn.add(body, head, pastille, beret);
	for (const x of [-0.09, 0.09]) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), matte(INK));
		eye.position.set(x, 1.24, 0.22);
		pawn.add(eye);
	}
	const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.38, 20), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.18, depthWrite: false }));
	shadow.rotation.x = -Math.PI / 2;
	scene.add(pawn, shadow);
	const who = { x: SPAWN[0], z: SPAWN[1], yaw: Math.PI, bob: 0 };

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
	type Frame = { group: THREE.Group; tex: THREE.CanvasTexture; key: string; x: number; flying: number };
	const frames = new Map<string, Frame>();
	const frameGeo = new THREE.PlaneGeometry(FRAME_W, FRAME_H), boxGeo = new THREE.BoxGeometry(FRAME_W + 0.12, FRAME_H + 0.12, 0.08);
	const frameAt = (item: Item, x: number) => {
		let f = frames.get(item.id);
		if (!f) {
			const tex = canvasTex(FRAME_UNITS[0] * 0.75, FRAME_UNITS[1] * 0.75);
			const group = new THREE.Group();
			const plate = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ map: tex }));
			plate.position.z = 0.045;
			// Its picture light washes the wall round it and pools on the marble below.
			const wash = pool(2.3, 2.7, 0.3);
			wash.rotation.x = 0;
			wash.position.set(0, 0.15, -0.04);
			const floorPool = pool(1.9, 1.5, 0.45);
			floorPool.position.set(0, -FRAME_Y + 0.02, 0.9);
			group.add(wash, floorPool, inked(new THREE.Mesh(boxGeo, matte(INK))), plate, block(0.7, 0.05, 0.12, 0, FRAME_H / 2 + 0.16, 0.08, BRASS));
			scene.add(group);
			f = { group, tex, key: '', x, flying: frames.size >= 2 && !opts.reduced ? 1 : 0 };
			if (f.flying) group.position.set(who.x, 2.2, who.z);
			else group.position.set(x, FRAME_Y, -HALL_Z + 0.06);
			frames.set(item.id, f);
		}
		f.x = x;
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

	// Open gaps: a dashed vermilion slot on the wall and a ring on the floor where to stand.
	const ghostTex = canvasTex(GHOST_UNITS[0] / 2, GHOST_UNITS[1] / 2);
	const slots = Array.from({ length: 3 }, () => {
		const group = new THREE.Group();
		const dash = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.8, FRAME_H)), new THREE.LineDashedMaterial({ color: VERMILION, dashSize: 0.08, gapSize: 0.05 }));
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
		group.add(dash, ghost, ring, hit);
		group.visible = false;
		scene.add(group);
		return { group, ghost, ring, hit, gap: 0 };
	});

	// The memories of 2046 along the corridor, each under its own lamp.
	const memories = new Map<string, { tex: THREE.CanvasTexture; key: string; lamp: THREE.Mesh; chips: THREE.Group; plate: THREE.Mesh; glow: THREE.Mesh }>();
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
			const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1cf }));
			lamp.position.set(0, 1.12, 0.25);
			const chips = new THREE.Group();
			chips.position.set(0, -1.02, 0.25);
			g.add(inked(new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.72, 0.08), matte(INK))), plate, lamp, block(0.9, 0.05, 0.36, 0, -1.08, 0.18, BRASS), chips);
			g.position.set(memoryX(i), 1.85, z + inward * 0.45);
			g.rotation.y = face;
			const glow = pool(1.8, 1.8, 0.5);
			glow.position.set(memoryX(i), 0.02, z + inward * 0.9);
			scene.add(g, glow);
			e = { tex, key: '', lamp, chips, plate, glow };
			memories.set(m.id, e);
		}
		const key = `${m.alive}|${m.jetons}|${fontsReady}`;
		if (key === e.key) return;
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
	let layout: Layout = { count: 2, open: [], lineOpen: false, memories: [] };
	function update(s: WorldState) {
		state = s;
		layout = { count: s.timeline.length, open: s.open, lineOpen: s.lineOpen, memories: s.memories.map((m) => ({ id: m.id, wall: m.wall, alive: m.alive })) };
		const ids = new Set(s.timeline.map((t) => t.id));
		for (const [id, f] of frames) if (!ids.has(id)) (scene.remove(f.group), f.tex.dispose(), frames.delete(id));
		s.timeline.forEach((item, i) => frameAt(item, frameX(i, s.timeline.length)));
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
	}
	document.fonts?.ready.then(() => ((fontsReady = true), state && update(state)));

	// Walking: keys and the thumb stick push the pawn relative to the screen; a tap walks it there by itself.
	const stick = { x: 0, y: 0 };
	let legs: [number, number][] = [], useOnArrival: NonNullable<Reach> | null = null;
	let here: Reach = null, corridor = false;
	const commande = createCommande(canvas, { use: () => here && opts.on.use(here), view() {}, leave() {}, lock() {}, gesture() {} });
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

	const resize = () => {
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.fov = camera.aspect < 1 ? 62 : 50;
		camera.updateProjectionMatrix();
	};
	const ro = new ResizeObserver(resize);
	ro.observe(canvas);
	resize();

	// The opening shot: the whole hall from high above the entrance, then down behind the visitor.
	let intro = opts.reduced ? 0 : 1;
	let heading = 0, raf = 0, paused = false, warm = false, last = performance.now();
	const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		// One frame is drawn even while paused, so the shaders compile behind the trailer.
		if (paused && warm) return;
		warm = true;
		const o = commande.read();
		// The camera looks north in the hall and east down the corridor; « forward » is always up the screen.
		const wantHeading = layout.lineOpen && who.x > HALL_X - 1.5 && Math.abs(who.z) < 3 ? -Math.PI / 2 : 0;
		heading = opts.reduced ? wantHeading : lerp(heading, wantHeading, Math.min(1, dt * 3));
		const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
		let up = o.forward + stick.y, side = o.strafe + o.turn + stick.x;
		const push = Math.hypot(up, side);
		let dx = 0, dz = 0;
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
			[who.x, who.z] = [nx, nz];
			who.bob += dt * 14;
		} else who.bob = 0;
		pawn.position.set(who.x, Math.abs(Math.sin(who.bob)) * 0.08, who.z);
		pawn.rotation.y = lerp(pawn.rotation.y, pawn.rotation.y + Math.atan2(Math.sin(who.yaw - pawn.rotation.y), Math.cos(who.yaw - pawn.rotation.y)), Math.min(1, dt * 12));
		shadow.position.set(who.x, 0.01, who.z);

		const r = reach(who.x, who.z, layout);
		if (!same(r, here)) ((here = r), opts.on.reach(r));
		if (!legs.length && useOnArrival) {
			const target = useOnArrival;
			useOnArrival = null;
			if (same(r, target)) opts.on.use(target);
		}
		if (inCorridorZone(who.x) !== corridor) ((corridor = !corridor), opts.on.zone(corridor));

		const tall = camera.aspect < 1, back = tall ? 6.4 : 6.6, high = tall ? 5.4 : 5;
		tmp.set(who.x - fx * back, high, who.z - fz * back);
		const ease = opts.reduced ? 1 : Math.min(1, dt * (intro > 0 ? 1.4 : 4));
		intro = Math.max(0, intro - dt / 2.5);
		camPos.lerp(tmp, ease);
		camLook.lerp(tmp.set(who.x + fx * 2.2, 1.3, who.z + fz * 2.2), ease);
		camera.position.copy(camPos);
		camera.lookAt(camLook);

		const carrying = state?.current && !inCorridorZone(who.x);
		hand.visible = Boolean(carrying);
		if (carrying) {
			hand.position.set(who.x, 2.25 + Math.sin(now / 400) * 0.03, who.z);
			hand.quaternion.copy(camera.quaternion);
			inkBar.scale.x = Math.max(0.001, state!.ink);
			(inkBar.material as THREE.MeshBasicMaterial).color.setHex(state!.ink < 0.3 ? VERMILION : INK);
		}
		for (const f of frames.values()) {
			const k = opts.reduced ? 1 : Math.min(1, dt * (f.flying ? 4 : 8));
			f.group.position.x = lerp(f.group.position.x, f.x, k);
			f.group.position.y = lerp(f.group.position.y, FRAME_Y, k);
			f.group.position.z = lerp(f.group.position.z, -HALL_Z + 0.06, k);
			if (f.flying && Math.abs(f.group.position.z + HALL_Z) < 0.1) f.flying = 0;
		}
		for (const sl of slots) {
			const on = sl.group.visible && here?.kind === 'gap' && here.gap === sl.gap;
			sl.ghost.visible = on;
			sl.ring.scale.setScalar(on ? 1.15 + Math.sin(now / 160) * 0.05 : 1);
		}
		renderer.render(scene, camera);
	}
	camPos.set(who.x, 5, who.z + 6.6);
	camLook.set(who.x, 1.3, who.z - 2.2);
	if (intro) (camPos.set(-2, 11, 15), camLook.set(4, 1.5, -2));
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
			renderer.dispose();
		}
	};
}
export type World = ReturnType<typeof createWorld>;
