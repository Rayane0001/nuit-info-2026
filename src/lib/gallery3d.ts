import * as THREE from 'three';

export type GalleryState = {
	timeline: { id: string; year: number; title: string; kind: 'reussite' | 'nuit'; verdict?: boolean }[];
	current: { id: string; title: string; kind: 'reussite' | 'nuit' } | null;
	remaining: number; alive: number; pending: boolean;
	lastId: string | null; lastOk: boolean | null; chosenGap: number | null; done: boolean;
};

export const WALL_R = 9;
export const STEP_RAD = (11 * Math.PI) / 180;
const EYE_Y = 1.6, FRAME_Y = 1.72, FRAME_W = 1.12, FRAME_H = 1.48, SLOT_W = 0.46, SLOT_H = 0.64, FOV_DEG = 42;
const HAND_W = 0.43, HAND_H = 0.27;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const frameAngle = (index: number, count: number): number => (index - (count - 1) / 2) * STEP_RAD;
export const gapAngle = (gap: number, count: number): number => (gap - count / 2) * STEP_RAD;
export const lookAngle = (theta: number, camZ: number): number => Math.atan2(WALL_R * Math.sin(theta), camZ + WALL_R * Math.cos(theta));

export function fitCameraZ(count: number, aspect: number, fovDeg = FOV_DEG): number {
	if (aspect < 1) return 0.2;
	const half = ((count - 1) / 2) * STEP_RAD + 0.17, tanH = Math.max(0.25, Math.tan((fovDeg * Math.PI) / 360) * aspect);
	return clamp(WALL_R * (Math.sin(half) / tanH - Math.cos(half)), 0.6, 5.2);
}

export const yawBounds = (count: number, camZ = 0): [number, number] => [
	lookAngle(frameAngle(0, count) - 0.08, camZ), lookAngle(frameAngle(count - 1, count) + 0.34, camZ)
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
	const lines: string[] = [];
	let cur = '';
	for (const w of text.split(/\s+/)) {
		const next = cur ? `${cur} ${w}` : w;
		if (ctx.measureText(next).width > maxW && cur) (lines.push(cur), (cur = w));
		else cur = next;
	}
	return cur ? [...lines, cur] : lines;
}

const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0): T => (o.position.set(x, y, z), (o.rotation.x = rx), (o.rotation.y = ry), o);
const wallArcGeo = (r: number, h: number, t0: number, t1: number, segs: number) => new THREE.CylinderGeometry(r, r, h, segs, 1, true, Math.PI - t1, t1 - t0).translate(0, h / 2, 0);
const arcLineGeo = (r: number, y: number, t0: number, t1: number, segs: number) =>
	new THREE.BufferGeometry().setFromPoints(Array.from({ length: segs + 1 }, (_, i) => { const t = lerp(t0, t1, i / segs); return new THREE.Vector3(r * Math.sin(t), y, -r * Math.cos(t)); }));
const rectSegmentsGeo = (w: number, h: number) => {
	const x = w / 2, y = h / 2, g = new THREE.BufferGeometry();
	return g.setAttribute('position', new THREE.Float32BufferAttribute([-x, -y, 0, x, -y, 0, x, -y, 0, x, y, 0, x, y, 0, -x, y, 0, -x, y, 0, -x, -y, 0], 3));
};
const boxEdgesGeo = (w: number, h: number, d: number) => { const b = new THREE.BoxGeometry(w, h, d), e = new THREE.EdgesGeometry(b); return (b.dispose(), e); };

export function createGallery(canvas: HTMLCanvasElement, opts: { onGap(gap: number): void }) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x090908);
	const fog = (scene.fog = new THREE.Fog(0x090908, 12, 27));
	const camera = at(new THREE.PerspectiveCamera(FOV_DEG, 1, 0.1, 45), 0, EYE_Y, 4.8);

	const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], texs: THREE.Texture[] = [];
	const tg = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
	const tm = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
	const tt = <T extends THREE.Texture>(t: T): T => (texs.push(t), t);
	const addMat = (map: THREE.Texture, color: number, opacity: number, dbl = false) =>
		tm(new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: dbl ? THREE.DoubleSide : THREE.FrontSide }));

	scene.add(new THREE.AmbientLight(0xf5f0e6, 0.24), new THREE.HemisphereLight(0xf5f0e6, 0x141413, 0.14));

	const makeGradTex = (radial: boolean) => {
		const c = Object.assign(document.createElement('canvas'), { width: radial ? 128 : 64, height: 128 }), g = c.getContext('2d')!;
		if (radial) {
			const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
			for (const [s, col] of [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,248,234,0.52)'], [1, 'rgba(255,248,234,0)']] as const) gr.addColorStop(s, col);
			g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
		} else {
			for (let y = 0; y < 128; y++) {
				const v = y / 127, hw = 10 + v * 21, a = Math.sin(v * Math.PI) * (1 - 0.3 * v) * 0.85;
				const gr = g.createLinearGradient(32 - hw, y, 32 + hw, y);
				gr.addColorStop(0, 'rgba(255,250,240,0)'); gr.addColorStop(0.5, `rgba(255,250,240,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,250,240,0)');
				g.fillStyle = gr; g.fillRect(32 - hw, y, hw * 2, 1);
			}
		}
		const t = tt(new THREE.CanvasTexture(c));
		return ((t.colorSpace = THREE.SRGBColorSpace), t);
	};
	const radialTex = makeGradTex(true), coneTex = makeGradTex(false);

	scene.add(at(new THREE.Mesh(tg(new THREE.CircleGeometry(28, 64)), tm(new THREE.MeshStandardMaterial({ color: 0x141413, roughness: 0.88, metalness: 0.05 }))), 0, 0, 0, -Math.PI / 2));
	const ringMat = tm(new THREE.LineBasicMaterial({ color: 0x3b3428, transparent: true, opacity: 0.55 }));
	for (const r of [6.0, WALL_R - 0.04]) scene.add(new THREE.Line(tg(arcLineGeo(r, 0.005, -1.6, 1.8, 72)), ringMat));

	// Split concave wall so the 2046 corridor opens cleanly right past the 2026 anchor.
	const wallMat = tm(new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.92, side: THREE.DoubleSide }));
	const trimMat = tm(new THREE.LineBasicMaterial({ color: 0x6e5d3b, transparent: true, opacity: 0.45 }));
	const makeWing = (t0: number, t1: number, segs: number) => {
		const grp = new THREE.Group();
		grp.add(new THREE.Mesh(tg(wallArcGeo(WALL_R, 4.6, t0, t1, segs)), wallMat));
		for (const y of [0.03, 0.55, 3.85]) grp.add(new THREE.Line(tg(arcLineGeo(WALL_R - 0.01, y, t0, t1, segs)), trimMat));
		return (scene.add(grp), grp);
	};
	const leftWall = makeWing(-2.5, 0, 64), rightWall = makeWing(0, 1.1, 28);

	const corridor = new THREE.Group(), darkWallMat = tm(new THREE.MeshStandardMaterial({ color: 0x121110, roughness: 0.95, side: THREE.DoubleSide }));
	const corrW = 2.08, corrH = 3.85, corrLen = 15, sideGeo = tg(new THREE.PlaneGeometry(corrLen, corrH));
	for (const sgn of [-1, 1]) corridor.add(at(new THREE.Mesh(sideGeo, darkWallMat), sgn * (corrW / 2), corrH / 2, -WALL_R - corrLen / 2, 0, -sgn * (Math.PI / 2)));
	corridor.add(
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(corrW, corrLen)), darkWallMat), 0, corrH, -WALL_R - corrLen / 2, Math.PI / 2),
		at(new THREE.LineSegments(tg(boxEdgesGeo(corrW, corrH, 0.18)), tm(new THREE.LineBasicMaterial({ color: 0xa6894a, transparent: true, opacity: 0.68 }))), 0, corrH / 2, -WALL_R),
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(2.6, 0.085)), tm(new THREE.MeshBasicMaterial({ color: 0xc9332b }))), -0.2, 0.012, -WALL_R + 0.35, -Math.PI / 2),
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(2.9, 0.7)), addMat(radialTex, 0xc9332b, 0.4)), -0.2, 0.009, -WALL_R + 0.35, -Math.PI / 2)
	);

	const bulbGeo = tg(new THREE.SphereGeometry(0.048, 10, 8)), capGeo = tg(new THREE.ConeGeometry(0.09, 0.07, 10));
	const capMat = tm(new THREE.MeshBasicMaterial({ color: 0x1b1917 })), cordMat = tm(new THREE.LineBasicMaterial({ color: 0x3a352e }));
	const haloGeo = tg(new THREE.PlaneGeometry(0.75, 0.75)), lampPoolGeo = tg(new THREE.PlaneGeometry(1.2, 1.2));
	const lamps = Array.from({ length: 7 }, (_, i) => {
		const lx = (i % 2 === 0 ? -1 : 1) * 0.24, ly = 2.62 - i * 0.035, lz = -WALL_R - 1.45 - i * 1.8;
		const bulbMat = tm(new THREE.MeshBasicMaterial({ color: 0xfff3d6 })), haloMat = addMat(radialTex, 0xf5e3be, 0.55), poolMat = addMat(radialTex, 0xf5e3be, 0.2);
		const halo = at(new THREE.Mesh(haloGeo, haloMat), lx, ly, lz);
		corridor.add(
			new THREE.Line(tg(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(lx, corrH, lz), new THREE.Vector3(lx, ly + 0.04, lz)])), cordMat),
			at(new THREE.Mesh(capGeo, capMat), lx, ly + 0.04, lz), at(new THREE.Mesh(bulbGeo, bulbMat), lx, ly, lz), halo, at(new THREE.Mesh(lampPoolGeo, poolMat), lx, 0.01, lz, -Math.PI / 2)
		);
		return { bulbMat, halo, haloMat, poolMat, mode: 'lit' as 'lit' | 'flicker' | 'dead', timer: 0 };
	});
	scene.add(corridor);

	const doorway = new THREE.Group();
	const doorLineMat = tm(new THREE.LineBasicMaterial({ color: 0xd8cfc0, transparent: true, opacity: 0.92 })), doorBrassMat = tm(new THREE.LineBasicMaterial({ color: 0xa6894a, transparent: true, opacity: 0.75 }));
	for (const [w, h, z, m] of [[2.5, 3.5, 2.7, doorLineMat], [2.15, 3.25, 2.4, doorBrassMat], [1.9, 3.05, 2.1, doorLineMat]] as const) doorway.add(at(new THREE.LineSegments(tg(boxEdgesGeo(w, h, 0.14)), m), 0, h / 2, z));
	scene.add(doorway);

	const DUST_N = 200, dustPos = new Float32Array(DUST_N * 3), dustSeed = new Float32Array(DUST_N);
	for (let i = 0; i < DUST_N; i++) {
		const a = (Math.random() - 0.45) * 2.1, r = 2.2 + Math.random() * 6.5;
		dustPos.set([r * Math.sin(a), 0.25 + Math.random() * 3.6, -r * Math.cos(a)], i * 3);
		dustSeed[i] = Math.random() * Math.PI * 2;
	}
	const dustGeo = tg(new THREE.BufferGeometry());
	dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
	scene.add(new THREE.Points(dustGeo, tm(new THREE.PointsMaterial({ map: radialTex, color: 0xe6decb, size: 0.055, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }))));

	const wallPoolGeo = tg(wallArcGeo(WALL_R - 0.015, 3.35, -0.145, 0.145, 8)), floorPoolGeo = tg(new THREE.PlaneGeometry(2.3, 2.3)), coneGeo = tg(new THREE.PlaneGeometry(2.4, 3.1));
	const frameBoxGeo = tg(new THREE.BoxGeometry(FRAME_W + 0.06, FRAME_H + 0.06, 0.045)), frameBoxMat = tm(new THREE.MeshStandardMaterial({ color: 0x141413, roughness: 0.72 }));
	const frameTrimGeo = tg(rectSegmentsGeo(FRAME_W + 0.02, FRAME_H + 0.02)), frameTrimMat = tm(new THREE.LineBasicMaterial({ color: 0xa6894a, transparent: true, opacity: 0.6 })), cartelGeo = tg(new THREE.PlaneGeometry(FRAME_W, FRAME_H));

	let fontsReady = false;
	const makeCardTex = (w: number, h: number) => {
		const tex = tt(new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: w, height: h })));
		return ((tex.colorSpace = THREE.SRGBColorSpace), (tex.anisotropy = maxAniso), tex);
	};
	const drawCardTex = (tex: THREE.CanvasTexture, title: string, kind: 'reussite' | 'nuit', item?: GalleryState['timeline'][number]) => {
		const cv = tex.image as HTMLCanvasElement, g = cv.getContext('2d')!, w = cv.width, h = cv.height, pad = item ? 18 : 14, ix = pad + 20, maxW = w - ix * 2;
		const tonight = item?.year === 2026 && item.verdict === undefined;
		g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, w, h);
		g.strokeStyle = item?.verdict === false ? '#c9332b' : '#141413'; g.lineWidth = 3; g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
		g.fillStyle = tonight ? '#c9332b' : '#141413'; g.fillRect(pad, pad, w - pad * 2, item ? 10 : 8);
		g.fillStyle = '#4a4843'; g.font = `500 ${item ? 18 : 17}px "IBM Plex Mono", monospace`;
		g.fillText(kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "SUJET D'UNE NUIT DE L'INFO", ix, item ? 62 : 54);
		if (!item) { g.textAlign = 'right'; g.fillStyle = '#c9332b'; g.fillText('À DATER', w - ix, 54); g.textAlign = 'left'; }
		g.fillStyle = '#a6894a'; g.fillRect(ix, item ? 78 : 68, maxW, 2);
		if (item) { g.fillStyle = tonight ? '#c9332b' : '#141413'; g.font = '600 84px "IBM Plex Mono", monospace'; g.fillText(String(item.year), ix - 2, 166); }
		g.fillStyle = '#141413';
		let fs = item ? 38 : 34, lh = item ? 46 : 42;
		g.font = `500 ${fs}px "EB Garamond Variable", Garamond, serif`;
		let lines = wrapText(g, title, maxW);
		if (lines.length > (item ? 5 : 4)) { fs = item ? 30 : 27; lh = fs + 7; g.font = `500 ${fs}px "EB Garamond Variable", Garamond, serif`; lines = wrapText(g, title, maxW); }
		lines.slice(0, item ? 8 : 6).forEach((ln, i) => g.fillText(ln, ix, (item ? 232 : 118) + i * lh));
		if (item) {
			if (item.verdict !== undefined) {
				const ok = item.verdict, label = ok ? 'BIEN INVENTORIÉ' : 'MAL INVENTORIÉ';
				g.save(); g.translate(256, 606); g.rotate(ok ? -0.035 : 0.045); g.font = '600 22px "IBM Plex Mono", monospace';
				const tw = g.measureText(label).width + 36;
				g.strokeStyle = g.fillStyle = ok ? '#141413' : '#c9332b';
				g.lineWidth = 3; g.strokeRect(-tw / 2, -26, tw, 42); g.lineWidth = 1.5; g.strokeRect(-tw / 2 + 5, -21, tw - 10, 32);
				g.textAlign = 'center'; g.fillText(label, 0, 2); g.restore();
			} else {
				g.fillStyle = '#a6894a'; g.fillRect(ix, 580, maxW, 1.5);
				g.fillStyle = tonight ? '#c9332b' : '#4a4843'; g.font = '600 22px "IBM Plex Mono", monospace';
				g.fillText(tonight ? 'CE SOIR' : 'PREMIÈRE NUIT', ix, 612);
			}
		}
		tex.needsUpdate = true;
	};

	type FrameObj = { root: THREE.Group; plaq: THREE.Group; tex: THREE.CanvasTexture; cartelMat: THREE.MeshBasicMaterial; wallPoolMat: THREE.MeshBasicMaterial; floorPoolMat: THREE.MeshBasicMaterial; coneMat: THREE.MeshBasicMaterial; key: string; angle: number; targetAngle: number; lit: number; flash: number; crookSign: number; hiddenForFlight: boolean };
	const frames = new Map<string, FrameObj>();
	const ensureFrame = (item: GalleryState['timeline'][number], targetAngle: number, isNew: boolean): FrameObj => {
		let f = frames.get(item.id);
		if (!f) {
			const tex = makeCardTex(512, 680), root = new THREE.Group(), cartelMat = tm(new THREE.MeshBasicMaterial({ map: tex, color: 0xf5f0e6 }));
			const wallPoolMat = addMat(radialTex, 0xe8dfd0, 0, true), floorPoolMat = addMat(radialTex, 0xe8dfd0, 0), coneMat = addMat(coneTex, 0xe8dfd0, 0, true);
			const plaq = at(new THREE.Group(), 0, FRAME_Y, -(WALL_R - 0.07));
			plaq.add(new THREE.Mesh(frameBoxGeo, frameBoxMat), at(new THREE.LineSegments(frameTrimGeo, frameTrimMat), 0, 0, 0.025), at(new THREE.Mesh(cartelGeo, cartelMat), 0, 0, 0.024));
			root.add(at(new THREE.Mesh(wallPoolGeo, wallPoolMat), 0, FRAME_Y - 1.55, 0), at(new THREE.Mesh(floorPoolGeo, floorPoolMat), 0, 0.008, -(WALL_R - 0.95), -Math.PI / 2), at(new THREE.Mesh(coneGeo, coneMat), 0, 2.95, -(WALL_R - 0.16), -0.06), plaq);
			scene.add(root);
			const hash = [...item.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
			f = { root, plaq, tex, cartelMat, wallPoolMat, floorPoolMat, coneMat, key: '', angle: targetAngle, targetAngle, lit: isNew ? 0 : 0.25, flash: 0, crookSign: hash % 2 ? 1 : -1, hiddenForFlight: false };
			frames.set(item.id, f);
		}
		f.targetAngle = targetAngle;
		const nextKey = `${item.year}|${item.title}|${item.kind}|${item.verdict}|${fontsReady}`;
		if (f.key !== nextKey) ((f.key = nextKey), drawCardTex(f.tex, item.title, item.kind, item));
		return f;
	};

	const handTex = makeCardTex(512, 320), handGroup = new THREE.Group(), handFaceMat = tm(new THREE.MeshBasicMaterial({ map: handTex, color: 0xf5f0e6 }));
	let handKey = '';
	const inkTrack = at(new THREE.Mesh(tg(new THREE.PlaneGeometry(HAND_W - 0.07, 0.016)), tm(new THREE.MeshBasicMaterial({ color: 0xd8d0c0 }))), 0, -HAND_H / 2 + 0.032, 0.014);
	const inkBarMat = tm(new THREE.MeshBasicMaterial({ color: 0x141413 }));
	const inkBar = at(new THREE.Mesh(tg(new THREE.PlaneGeometry(HAND_W - 0.07, 0.016).translate((HAND_W - 0.07) / 2, 0, 0)), inkBarMat), -(HAND_W - 0.07) / 2, -HAND_H / 2 + 0.032, 0.016);
	handGroup.add(new THREE.Mesh(tg(new THREE.BoxGeometry(HAND_W + 0.03, HAND_H + 0.03, 0.02)), frameBoxMat), at(new THREE.Mesh(tg(new THREE.PlaneGeometry(HAND_W, HAND_H)), handFaceMat), 0, 0, 0.012), inkTrack, inkBar);
	scene.add(handGroup);

	const slotLineGeo = tg(rectSegmentsGeo(SLOT_W, SLOT_H)), slotGhostGeo = tg(new THREE.PlaneGeometry(SLOT_W - 0.03, SLOT_H - 0.03));
	const slotHitGeo = tg(new THREE.PlaneGeometry(0.58, FRAME_H)), hitMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
	const slots = Array.from({ length: 9 }, (_, i) => {
		const root = new THREE.Group(), box = at(new THREE.Group(), 0, FRAME_Y, -(WALL_R - 0.09));
		const lineMat = tm(new THREE.LineDashedMaterial({ color: 0xc9332b, dashSize: 0.05, gapSize: 0.036, transparent: true, opacity: 0.45 }));
		const dash = new THREE.LineSegments(slotLineGeo, lineMat); dash.computeLineDistances();
		const ghostMat = tm(new THREE.MeshBasicMaterial({ map: handTex, color: 0xf5dcd8, transparent: true, opacity: 0 }));
		const hit = new THREE.Mesh(slotHitGeo, hitMat); hit.userData.gap = i + 1;
		box.add(dash, at(new THREE.Mesh(slotGhostGeo, ghostMat), 0, 0, -0.004), hit);
		root.add(box); root.visible = false; scene.add(root);
		return { root, box, lineMat, ghostMat, hit, angle: 0, targetAngle: 0, hover: 0 };
	});

	let curState: GalleryState = { timeline: [], current: null, remaining: 1, alive: 7, pending: false, lastId: null, lastOk: null, chosenGap: null, done: false };
	let prevAlive = 7, prevLastId: string | null = null, prevCount = 0, hoveredGap: number | null = null;
	type Flight = { id: string; ok: boolean; t: number; startPos: THREE.Vector3; startQuat: THREE.Quaternion; wrongAngle: number | null; trueIdx: number; count: number; settled: boolean };
	let flight: Flight | null = null;
	let camZ = 0.6, yaw = 0, yawVel = 0, autoYaw: number | null = null, introT = 0, elapsed = 0, corrTheta = 0.32;

	const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
	const tmpV = new THREE.Vector3(), midPos = new THREE.Vector3(), truePos = new THREE.Vector3();
	const midQ = new THREE.Quaternion(), trueQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, 0));

	const pickSlot = (clientX: number, clientY: number): number | null => {
		if (curState.pending || curState.done || !curState.current) return null;
		const rect = canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return null;
		ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
		raycaster.setFromCamera(ndc, camera);
		const hits = slots.slice(0, Math.max(0, curState.timeline.length - 1)).filter((s) => s.root.visible).map((s) => s.hit);
		return (raycaster.intersectObjects(hits, false)[0]?.object.userData.gap as number) ?? null;
	};

	let downX = 0, downY = 0, lastX = 0, lastMoveT = 0, isDown = false, captured = false;
	const events: [keyof HTMLElementEventMap, (e: PointerEvent) => void][] = [
		['pointerdown', (e) => { isDown = true; captured = false; downX = lastX = e.clientX; downY = e.clientY; lastMoveT = performance.now(); yawVel = 0; autoYaw = null; }],
		['pointermove', (e) => {
			if (!isDown) { hoveredGap = pickSlot(e.clientX, e.clientY); canvas.style.cursor = hoveredGap !== null ? 'pointer' : 'grab'; return; }
			const dx = e.clientX - lastX, now = performance.now(), dtMs = Math.max(8, now - lastMoveT);
			lastX = e.clientX; lastMoveT = now; hoveredGap = null;
			if (!captured && Math.abs(e.clientX - downX) > 6 && Math.abs(e.clientX - downX) > Math.abs(e.clientY - downY)) (captured = true, canvas.setPointerCapture?.(e.pointerId));
			if (captured || e.pointerType === 'mouse') { const dYaw = -(dx / Math.max(320, canvas.clientWidth)) * 1.35; yaw += dYaw; yawVel = (dYaw / dtMs) * 1000; }
		}],
		['pointerup', (e) => {
			if (isDown && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) { const gap = pickSlot(e.clientX, e.clientY); if (gap !== null) opts.onGap(gap); }
			isDown = captured = false;
		}],
		['pointercancel', () => { isDown = captured = false; hoveredGap = null; }],
		['pointerleave', () => { if (!isDown) hoveredGap = null; }]
	];
	for (const [ev, fn] of events) canvas.addEventListener(ev, fn as EventListener);

	const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h) (renderer.setSize(w, h, false), (camera.aspect = w / h), camera.updateProjectionMatrix()); };
	const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

	const setWallPose = (theta: number, rotZ: number, outPos: THREE.Vector3, outQ: THREE.Quaternion) => (
		outPos.set((WALL_R - 0.05) * Math.sin(theta), FRAME_Y, -(WALL_R - 0.05) * Math.cos(theta)), outQ.setFromEuler(tmpE.set(0, -theta, rotZ))
	);

	const syncState = (s: GalleryState) => {
		const wasEmpty = curState.timeline.length === 0;
		curState = s;
		if (s.alive > prevAlive) lamps.forEach((l, i) => i < s.alive && ((l.mode = 'lit'), (l.timer = 0)));
		else if (s.alive < prevAlive) lamps.forEach((l, i) => i >= s.alive && l.mode === 'lit' && ((l.mode = 'flicker'), (l.timer = 0)));
		prevAlive = s.alive;

		const count = s.timeline.length, ids = new Set(s.timeline.map((x) => x.id));
		for (const [id, f] of frames) if (!ids.has(id)) (scene.remove(f.root), frames.delete(id));
		const newPlacement = Boolean(s.lastId && s.lastId !== prevLastId && s.pending);
		prevLastId = s.lastId;

		s.timeline.forEach((item, i) => {
			const ang = frameAngle(i, count), f = ensureFrame(item, ang, prevCount > 0 && item.id === s.lastId);
			if (prevCount === 0) f.angle = ang;
			if (newPlacement && item.id === s.lastId) {
				f.hiddenForFlight = true; f.lit = 0;
				const wrongAng = !s.lastOk && s.chosenGap !== null ? gapAngle(s.chosenGap, Math.max(2, count - 1)) : null;
				flight = { id: item.id, ok: Boolean(s.lastOk), t: 0, startPos: handGroup.position.clone(), startQuat: handGroup.quaternion.clone(), wrongAngle: wrongAng, trueIdx: i, count, settled: false };
			}
		});
		prevCount = count;
		for (let g = 1; g < count; g++) { const sl = slots[g - 1]; if (sl) ((sl.targetAngle = gapAngle(g, count)), wasEmpty && (sl.angle = sl.targetAngle)); }
		if (s.current) { const hk = `${s.current.id}|${fontsReady}`; if (hk !== handKey) ((handKey = hk), drawCardTex(handTex, s.current.title, s.current.kind)); }
		if (wasEmpty && count > 0) stepFrame(performance.now());
	};
	document.fonts?.ready.then(() => { fontsReady = true; syncState(curState); });

	let raf = 0, paused = false, disposed = false, lastNow = performance.now();
	function stepFrame(now: number) {
		const dt = clamp((now - lastNow) / 1000, 0.001, 0.1);
		lastNow = now; elapsed += dt; introT = Math.min(3.2, introT + dt);

		const count = Math.max(2, curState.timeline.length);
		camZ = lerp(camZ, fitCameraZ(count, camera.aspect || 1), Math.min(1, dt * 4.5));
		const activeCamZ = camZ + Math.pow(1 - Math.min(1, introT / 2.4), 3) * 4.2;
		fog.near = activeCamZ + 10.5; fog.far = activeCamZ + 26;

		if ((doorway.visible = introT < 2.5)) {
			const fade = introT > 1.7 ? clamp(1 - (introT - 1.7) / 0.8, 0, 1) : 1;
			doorLineMat.opacity = 0.92 * fade; doorBrassMat.opacity = 0.75 * fade;
		}

		const [minYaw, maxYaw] = yawBounds(count, camZ);
		if (autoYaw !== null) yaw = lerp(yaw, autoYaw, Math.min(1, dt * 5.5));
		else if (!isDown) ((yaw += yawVel * dt), (yawVel *= Math.exp(-5.5 * dt)));
		yaw = clamp(yaw, minYaw, maxYaw);
		at(camera, 0, EYE_Y, activeCamZ, 0, -yaw); camera.updateMatrixWorld();

		corrTheta = lerp(corrTheta, frameAngle(count - 1, count) + 0.235, Math.min(1, dt * 7));
		corridor.rotation.y = -corrTheta; leftWall.rotation.y = -(corrTheta - 0.115); rightWall.rotation.y = -(corrTheta + 0.115);

		const corrIntro = Math.min(1, 0.25 + introT / 1.4);
		for (const l of lamps) {
			l.halo.quaternion.copy(camera.quaternion);
			let lv = l.mode === 'dead' ? 0 : 1;
			if (l.mode === 'flicker') { l.timer += dt; lv = l.timer > 0.85 ? ((l.mode = 'dead'), 0) : Math.sin(l.timer * 58) * Math.cos(l.timer * 23) > 0.1 ? 0.85 : 0.06; }
			l.bulbMat.color.setHex(l.mode === 'dead' ? 0x1e1c1a : l.mode === 'flicker' ? (lv > 0.2 ? 0xffb088 : 0xc9332b) : 0xfff3d6);
			l.haloMat.opacity = 0.55 * lv * corrIntro; l.poolMat.opacity = 0.2 * lv * corrIntro;
		}

		curState.timeline.forEach((item, idx) => {
			const f = frames.get(item.id);
			if (!f) return;
			f.angle = lerp(f.angle, f.targetAngle, Math.min(1, dt * 8));
			f.root.rotation.y = -f.angle; f.plaq.visible = !f.hiddenForFlight;
			const gate = idx === 0 ? Math.min(1, 0.3 + introT / 1.1) : item.year === 2026 && item.verdict === undefined ? Math.min(1, 0.2 + Math.max(0, introT - 0.4) / 1.2) : 1;
			f.lit = lerp(f.lit, f.hiddenForFlight ? 0 : gate, Math.min(1, dt * 5));
			f.flash = Math.max(0, f.flash - dt * 2.2);
			const wrong = item.verdict === false, col = wrong ? 0xc9332b : 0xe8dfd0;
			f.plaq.rotation.z = lerp(f.plaq.rotation.z, wrong ? f.crookSign * ((4 * Math.PI) / 180) : 0, Math.min(1, dt * 8));
			f.wallPoolMat.color.setHex(col); f.floorPoolMat.color.setHex(col); f.coneMat.color.setHex(col);
			f.wallPoolMat.opacity = ((wrong ? 0.32 : 0.5) + f.flash * 0.35) * f.lit;
			f.floorPoolMat.opacity = (wrong ? 0.22 : 0.34) * f.lit;
			f.coneMat.opacity = (wrong ? 0.09 : 0.16) * f.lit;
			f.cartelMat.color.setHex(f.flash > 0.55 && !wrong ? 0x141413 : wrong ? 0xdfc9c4 : f.lit > 0.15 ? 0xf5f0e6 : 0x5c5850);
		});

		const showSlots = !curState.pending && !curState.done && curState.current !== null && introT > 0.9, slotIntro = clamp((introT - 0.9) / 0.5, 0, 1);
		for (let i = 0; i < slots.length; i++) {
			const sl = slots[i];
			if (!(sl.root.visible = showSlots && i < count - 1)) continue;
			sl.angle = lerp(sl.angle, sl.targetAngle, Math.min(1, dt * 8)); sl.root.rotation.y = -sl.angle;
			sl.hover = lerp(sl.hover, hoveredGap === i + 1 ? 1 : 0, Math.min(1, dt * 12));
			sl.lineMat.opacity = (0.42 + 0.58 * sl.hover) * slotIntro; sl.ghostMat.opacity = 0.84 * sl.hover;
			sl.box.scale.set(1 + 0.2 * sl.hover, 1 + 0.2 * sl.hover, 1); sl.box.position.z = -(WALL_R - 0.09 - 0.14 * sl.hover);
		}

		if (flight) {
			flight.t += dt;
			const u = Math.min(1, flight.t / 1.02), targetF = frames.get(flight.id), trueAng = frameAngle(flight.trueIdx, flight.count);
			setWallPose(trueAng, flight.ok ? 0 : (targetF?.crookSign ?? 1) * ((4 * Math.PI) / 180), truePos, trueQ);
			handGroup.visible = !flight.settled; inkTrack.visible = inkBar.visible = false;
			const settle = (withFlash: boolean) => {
				if (flight && !flight.settled) ((flight.settled = true), (handGroup.visible = false), handFaceMat.color.setHex(0xf5f0e6), targetF && ((targetF.hiddenForFlight = false), (targetF.lit = 1), withFlash && (targetF.flash = 1)));
			};
			if (flight.ok) {
				const k = Math.min(1, u / 0.56), ease = 1 - Math.pow(1 - k, 3);
				handGroup.position.lerpVectors(flight.startPos, truePos, ease).setY(handGroup.position.y + Math.sin(k * Math.PI) * 0.25);
				handGroup.quaternion.slerpQuaternions(flight.startQuat, trueQ, ease);
				handGroup.scale.set(lerp(1, FRAME_W / HAND_W, ease), lerp(1, FRAME_H / HAND_H, ease), 1);
				if (k >= 1) settle(true);
			} else {
				if (flight.wrongAngle !== null) setWallPose(flight.wrongAngle, 0, midPos, midQ);
				else (midPos.copy(flight.startPos).add(tmpV.set(0, 0.12, -0.4)), midQ.copy(flight.startQuat));
				if (u < 0.34) {
					const ease = 1 - Math.pow(1 - u / 0.34, 3), s = 1 + 0.55 * ease;
					handGroup.position.lerpVectors(flight.startPos, midPos, ease); handGroup.quaternion.slerpQuaternions(flight.startQuat, midQ, ease); handGroup.scale.set(s, s, 1);
				} else if (u < 0.56) {
					const sh = Math.sin(((u - 0.34) / 0.22) * Math.PI * 6) * 0.14, a = flight.wrongAngle ?? yaw;
					handGroup.position.copy(midPos).add(tmpV.set(sh * Math.cos(a), 0, sh * Math.sin(a)));
					handGroup.quaternion.copy(midQ); handFaceMat.color.setHex(0xf2b8b2); autoYaw = clamp(lookAngle(trueAng, camZ), minYaw, maxYaw);
				} else {
					const k = Math.min(1, (u - 0.56) / 0.38), ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
					handGroup.position.lerpVectors(midPos, truePos, ease).setZ(handGroup.position.z + Math.sin(k * Math.PI) * 0.6);
					handGroup.quaternion.slerpQuaternions(midQ, trueQ, ease); handGroup.scale.set(lerp(1.55, FRAME_W / HAND_W, ease), lerp(1.55, FRAME_H / HAND_H, ease), 1);
					if (k >= 1) settle(false);
				}
			}
			if (u >= 1) ((flight = null), handFaceMat.color.setHex(0xf5f0e6));
		} else if (curState.current && !curState.done && !curState.pending) {
			const rise = 1 - Math.pow(1 - clamp((introT - 1.45) / 0.6, 0, 1), 3), wide = (camera.aspect || 1) > 1.25;
			handGroup.visible = rise > 0.01; handGroup.scale.set(1, 1, 1);
			tmpV.set(wide ? 0.22 : 0, (wide ? -0.3 : -0.31) - (1 - rise) * 0.32 + Math.sin(elapsed * 2.1) * 0.006, -1.35);
			handGroup.position.copy(tmpV.applyQuaternion(camera.quaternion).add(camera.position));
			handGroup.quaternion.copy(camera.quaternion).multiply(tiltQ);
			inkTrack.visible = inkBar.visible = true;
			const rem = clamp(curState.remaining, 0.001, 1);
			inkBar.scale.x = rem; inkBarMat.color.setHex(rem < 0.3 ? 0xc9332b : 0x141413);
		} else handGroup.visible = false;

		const dp = dustGeo.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < DUST_N; i++) {
			const y = dp.getY(i) + dt * 0.045;
			dp.setY(i, y > 4.0 ? 0.25 : y); dp.setX(i, dp.getX(i) + Math.sin(elapsed * 0.5 + dustSeed[i]) * dt * 0.018);
		}
		dp.needsUpdate = true;
		renderer.render(scene, camera);
	}

	const loop = (now: number) => {
		if (disposed || paused) { raf = 0; return; }
		stepFrame(now); raf = requestAnimationFrame(loop);
	};
	raf = requestAnimationFrame(loop);

	return {
		update: syncState,
		setPaused(next: boolean) {
			if (disposed || paused === next) return;
			paused = next;
			if (paused && raf) (cancelAnimationFrame(raf), (raf = 0));
			else if (!paused && !raf) ((lastNow = performance.now()), (raf = requestAnimationFrame(loop)));
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			if (raf) cancelAnimationFrame(raf);
			ro.disconnect();
			for (const [ev, fn] of events) canvas.removeEventListener(ev, fn as EventListener);
			geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texs.forEach((t) => t.dispose());
			renderer.dispose();
		}
	};
}
