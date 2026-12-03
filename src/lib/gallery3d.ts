import * as THREE from 'three';

export type GalleryState = {
	timeline: { id: string; year: number; title: string; kind: 'reussite' | 'nuit'; verdict?: boolean }[];
	current: { id: string; title: string; kind: 'reussite' | 'nuit' } | null;
	remaining: number; alive: number; pending: boolean;
	lastId: string | null; lastOk: boolean | null; chosenGap: number | null; done: boolean;
};

export const WALL_R = 11.5;
export const STEP_RAD = (13.8 * Math.PI) / 180;
const EYE_Y = 1.62, FRAME_Y = 2.18, FRAME_W = 1.66, FRAME_H = 2.2, SLOT_W = 0.78, SLOT_H = 1.54, FOV_DEG = 44;
const HAND_W = 0.48, HAND_H = 0.27;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const frameAngle = (index: number, count: number): number => (index - (count - 1) / 2) * STEP_RAD;
export const gapAngle = (gap: number, count: number): number => (gap - count / 2) * STEP_RAD;
export const lookAngle = (theta: number, camZ: number): number => Math.atan2(WALL_R * Math.sin(theta), camZ + WALL_R * Math.cos(theta));

export const wallDistance = (aspect: number, fovDeg = FOV_DEG): number =>
	clamp(3.55 / 0.85 / 2 / Math.max(0.22, Math.tan((fovDeg * Math.PI) / 360) * aspect), 5.2, 7.6);

export function fitCameraZ(count: number, aspect: number, fovDeg = FOV_DEG): number {
	if (aspect < 1.05) return -(WALL_R - wallDistance(aspect, fovDeg));
	const half = ((count - 1) / 2) * STEP_RAD + 0.28, tanH = Math.max(0.3, Math.tan((fovDeg * Math.PI) / 360) * aspect);
	return clamp(WALL_R * (Math.sin(half) / tanH - Math.cos(half)), -2.1, 8.2);
}

export const yawBounds = (count: number, camZ = 0, mobile = false): [number, number] =>
	mobile ? [frameAngle(0, count) - 0.08, frameAngle(count - 1, count) + 0.34] : [lookAngle(frameAngle(0, count) - 0.08, camZ), lookAngle(frameAngle(count - 1, count) + 0.36, camZ)];

function wrapClamp(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
	const lines: string[] = [];
	let cur = '';
	for (const w of text.split(/\s+/)) {
		const next = cur ? `${cur} ${w}` : w;
		if (ctx.measureText(next).width > maxW && cur) (lines.push(cur), (cur = w));
		else cur = next;
	}
	if (cur) lines.push(cur);
	if (lines.length <= maxLines) return lines;
	const kept = lines.slice(0, maxLines);
	let last = kept[maxLines - 1].replace(/[.,;:!?»"\s]+$/, '');
	while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1).trimEnd();
	return ((kept[maxLines - 1] = `${last}…`), kept);
}

const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0): T => (o.position.set(x, y, z), (o.rotation.x = rx), (o.rotation.y = ry), o);
const wallArcGeo = (r: number, h: number, t0: number, t1: number, segs: number) => new THREE.CylinderGeometry(r, r, h, segs, 1, true, Math.PI - t1, t1 - t0).translate(0, h / 2, 0);
const arcLineGeo = (r: number, y: number, t0: number, t1: number, segs: number) =>
	new THREE.BufferGeometry().setFromPoints(Array.from({ length: segs + 1 }, (_, i) => { const t = lerp(t0, t1, i / segs); return new THREE.Vector3(r * Math.sin(t), y, -r * Math.cos(t)); }));
const rectSegmentsGeo = (w: number, h: number) =>
	new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0, -w / 2, h / 2, 0, -w / 2, -h / 2, 0], 3));
const boxEdgesGeo = (w: number, h: number, d: number) => { const b = new THREE.BoxGeometry(w, h, d), e = new THREE.EdgesGeometry(b); return (b.dispose(), e); };

export function createGallery(canvas: HTMLCanvasElement, opts: { onGap(gap: number): void }) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x0c0a08);
	const fog = (scene.fog = new THREE.Fog(0x0c0a08, 10, 26));
	const camera = at(new THREE.PerspectiveCamera(FOV_DEG, 1, 0.1, 50), 0, EYE_Y, 2.5);

	const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], texs: THREE.Texture[] = [];
	const tg = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
	const tm = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
	const tt = <T extends THREE.Texture>(t: T): T => (texs.push(t), t);
	const addMat = (map: THREE.Texture, color: number, opacity: number, dbl = false) =>
		tm(new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: dbl ? THREE.DoubleSide : THREE.FrontSide }));
	const mkCanvasTex = (w: number, h: number, aniso = 1) => {
		const t = tt(new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: w, height: h })));
		return ((t.colorSpace = THREE.SRGBColorSpace), (t.anisotropy = aniso), t);
	};

	// Pure white-alpha spotlight & radial textures so warm ivory and vermilion pools never muddy or turn pink.
	const radialTex = mkCanvasTex(128, 128), spotTex = mkCanvasTex(256, 512);
	{
		const rg = (radialTex.image as HTMLCanvasElement).getContext('2d')!, gr = rg.createRadialGradient(64, 64, 2, 64, 64, 64);
		for (const [s, a] of [[0, 1], [0.35, 0.65], [0.7, 0.2], [1, 0]] as const) gr.addColorStop(s, `rgba(255,255,255,${a})`);
		rg.fillStyle = gr; rg.fillRect(0, 0, 128, 128);
		const sg = (spotTex.image as HTMLCanvasElement).getContext('2d')!;
		for (let y = 0; y < 290; y++) {
			const v = y / 290, hw = 24 + v * 92, lg = sg.createLinearGradient(128 - hw, y, 128 + hw, y);
			lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${(Math.sin(v * Math.PI) * 0.22).toFixed(3)})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
			sg.fillStyle = lg; sg.fillRect(128 - hw, y, hw * 2, 1);
		}
		sg.save(); sg.translate(128, 286); sg.scale(1, 1.68);
		const eg = sg.createRadialGradient(0, 0, 8, 0, 0, 118);
		for (const [s, a] of [[0, 1], [0.38, 0.88], [0.68, 0.36], [0.9, 0.07], [1, 0]] as const) eg.addColorStop(s, `rgba(255,255,255,${a})`);
		sg.fillStyle = eg; sg.beginPath(); sg.arc(0, 0, 118, 0, Math.PI * 2); sg.fill(); sg.restore();
	}

	scene.add(at(new THREE.Mesh(tg(new THREE.CircleGeometry(34, 64)), tm(new THREE.MeshBasicMaterial({ color: 0x13110e }))), 0, 0, 0, -Math.PI / 2));
	const ringMat = tm(new THREE.LineBasicMaterial({ color: 0x262119, transparent: true, opacity: 0.55 }));
	for (const r of [WALL_R - 4.5, WALL_R - 0.05]) scene.add(new THREE.Line(tg(arcLineGeo(r, 0.005, -1.8, 1.9, 72)), ringMat));

	const wallMat = tm(new THREE.MeshBasicMaterial({ color: 0x1a1713, side: THREE.DoubleSide })), trimMat = tm(new THREE.LineBasicMaterial({ color: 0x2c251c, transparent: true, opacity: 0.5 }));
	const makeWing = (t0: number, t1: number, segs: number) => {
		const grp = new THREE.Group();
		grp.add(new THREE.Mesh(tg(wallArcGeo(WALL_R, 5.2, t0, t1, segs)), wallMat));
		for (const y of [0.03, 0.65, 4.35]) grp.add(new THREE.Line(tg(arcLineGeo(WALL_R - 0.01, y, t0, t1, segs)), trimMat));
		return (scene.add(grp), grp);
	};
	const leftWall = makeWing(-2.6, 0, 64), rightWall = makeWing(0, 1.2, 28);

	const corridor = new THREE.Group(), darkWallMat = tm(new THREE.MeshBasicMaterial({ color: 0x100e0c, side: THREE.DoubleSide }));
	const corrW = 2.3, corrH = 4.25, corrLen = 15, sideGeo = tg(new THREE.PlaneGeometry(corrLen, corrH));
	for (const sgn of [-1, 1]) corridor.add(at(new THREE.Mesh(sideGeo, darkWallMat), sgn * (corrW / 2), corrH / 2, -WALL_R - corrLen / 2, 0, -sgn * (Math.PI / 2)));
	corridor.add(
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(corrW, corrLen)), darkWallMat), 0, corrH, -WALL_R - corrLen / 2, Math.PI / 2),
		at(new THREE.LineSegments(tg(boxEdgesGeo(corrW, corrH, 0.18)), tm(new THREE.LineBasicMaterial({ color: 0x8c733e, transparent: true, opacity: 0.72 }))), 0, corrH / 2, -WALL_R),
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(2.9, 0.095)), tm(new THREE.MeshBasicMaterial({ color: 0xc9332b }))), -0.25, 0.012, -WALL_R + 0.4, -Math.PI / 2),
		at(new THREE.Mesh(tg(new THREE.PlaneGeometry(3.2, 0.85)), addMat(radialTex, 0xc9332b, 0.48)), -0.25, 0.009, -WALL_R + 0.4, -Math.PI / 2)
	);

	const bulbGeo = tg(new THREE.SphereGeometry(0.052, 10, 8)), capGeo = tg(new THREE.ConeGeometry(0.095, 0.075, 10));
	const capMat = tm(new THREE.MeshBasicMaterial({ color: 0x1b1917 })), cordMat = tm(new THREE.LineBasicMaterial({ color: 0x3a332a }));
	const haloGeo = tg(new THREE.PlaneGeometry(0.85, 0.85)), lampPoolGeo = tg(new THREE.PlaneGeometry(1.3, 1.3));
	const lamps = Array.from({ length: 7 }, (_, i) => {
		const lx = (i % 2 === 0 ? -1 : 1) * 0.28, ly = 2.85 - i * 0.04, lz = -WALL_R - 1.5 - i * 1.85;
		const bulbMat = tm(new THREE.MeshBasicMaterial({ color: 0xfff3d6 })), haloMat = addMat(radialTex, 0xf5e3be, 0), poolMat = addMat(radialTex, 0xf5e3be, 0);
		const halo = at(new THREE.Mesh(haloGeo, haloMat), lx, ly, lz);
		corridor.add(new THREE.Line(tg(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(lx, corrH, lz), new THREE.Vector3(lx, ly + 0.04, lz)])), cordMat), at(new THREE.Mesh(capGeo, capMat), lx, ly + 0.04, lz), at(new THREE.Mesh(bulbGeo, bulbMat), lx, ly, lz), halo, at(new THREE.Mesh(lampPoolGeo, poolMat), lx, 0.01, lz, -Math.PI / 2));
		return { bulbMat, halo, haloMat, poolMat, mode: 'lit' as 'lit' | 'flicker' | 'dead', timer: 0, idx: i };
	});
	scene.add(corridor);

	const doorway = new THREE.Group();
	const doorLineMat = tm(new THREE.LineBasicMaterial({ color: 0xefe5d0, transparent: true, opacity: 0.95 })), doorBrassMat = tm(new THREE.LineBasicMaterial({ color: 0xb89650, transparent: true, opacity: 0.85 }));
	for (const [w, h, z, m] of [[2.6, 2.58, 3.8, doorLineMat], [2.28, 2.42, 2.9, doorBrassMat], [1.98, 2.26, 2.0, doorLineMat], [1.74, 2.12, 1.15, doorBrassMat]] as const) doorway.add(at(new THREE.LineSegments(tg(boxEdgesGeo(w, h, 0.12)), m), 0, h / 2, z));
	for (const sgn of [-1, 1]) doorway.add(new THREE.Line(tg(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sgn * 1.15, 0.02, 4.6), new THREE.Vector3(sgn * 0.87, 0.02, 0.9)])), doorBrassMat));
	scene.add(doorway);

	const CONE_MOTES = 24, coneDustPos = new Float32Array(CONE_MOTES * 3);
	for (let i = 0; i < CONE_MOTES; i++) {
		const y = 0.85 + Math.random() * 2.9, spread = 0.25 + (1 - (y - 0.85) / 2.9) * 0.65;
		coneDustPos.set([(Math.random() - 0.5) * 2 * spread, y, -(WALL_R - 0.22 - Math.random() * 0.85)], i * 3);
	}
	const coneDustGeo = tg(new THREE.BufferGeometry());
	coneDustGeo.setAttribute('position', new THREE.BufferAttribute(coneDustPos, 3));

	const wallPoolGeo = tg(wallArcGeo(WALL_R - 0.02, 4.45, -0.145, 0.145, 10)), floorPoolGeo = tg(new THREE.PlaneGeometry(2.6, 1.9));
	const frameBoxGeo = tg(new THREE.BoxGeometry(FRAME_W + 0.08, FRAME_H + 0.08, 0.055)), frameBoxMat = tm(new THREE.MeshBasicMaterial({ color: 0x0d0c0a }));
	const frameTrimGeo = tg(rectSegmentsGeo(FRAME_W + 0.03, FRAME_H + 0.03)), frameTrimMat = tm(new THREE.LineBasicMaterial({ color: 0xa6894a, transparent: true, opacity: 0.65 })), cartelGeo = tg(new THREE.PlaneGeometry(FRAME_W, FRAME_H));

	let fontsReady = false;
	const drawFrameTex = (tex: THREE.CanvasTexture, item: GalleryState['timeline'][number]) => {
		const cv = tex.image as HTMLCanvasElement, g = cv.getContext('2d')!, w = cv.width, h = cv.height, pad = 26, ix = 58, maxW = w - ix * 2;
		const tonight = item.year === 2026 && item.verdict === undefined;
		g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, w, h);
		g.strokeStyle = item.verdict === false ? '#c9332b' : '#141413'; g.lineWidth = 5; g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
		g.fillStyle = tonight ? '#c9332b' : '#141413'; g.fillRect(pad, pad, w - pad * 2, 18);
		g.fillStyle = '#4a4843'; g.font = '600 28px "IBM Plex Mono", monospace';
		g.fillText(item.kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "NUIT DE L'INFO", ix, 86);
		g.fillStyle = '#a6894a'; g.fillRect(ix, 108, maxW, 3);
		g.fillStyle = tonight ? '#c9332b' : '#141413'; g.font = '700 228px "IBM Plex Mono", monospace';
		g.fillText(String(item.year), ix - 8, 336);
		g.fillStyle = '#141413'; g.font = '600 58px "EB Garamond Variable", Garamond, serif';
		wrapClamp(g, item.title, maxW, 4).forEach((ln, i) => g.fillText(ln, ix, 434 + i * 70));

		if (item.verdict !== undefined) {
			const ok = item.verdict, label = ok ? 'BIEN INVENTORIÉ' : 'MAL INVENTORIÉ';
			g.save(); g.translate(w / 2, 886); g.rotate(ok ? -0.095 : 0.105); g.font = '700 40px "IBM Plex Mono", monospace';
			const tw = Math.min(w - 90, g.measureText(label).width + 64);
			g.strokeStyle = g.fillStyle = ok ? '#141413' : '#c9332b';
			g.lineWidth = 6; g.strokeRect(-tw / 2, -52, tw, 84); g.lineWidth = 2.5; g.strokeRect(-tw / 2 + 10, -42, tw - 20, 64);
			g.textAlign = 'center'; g.fillText(label, 0, 4); g.restore();
		} else {
			g.fillStyle = '#a6894a'; g.fillRect(ix, 846, maxW, 3);
			g.fillStyle = tonight ? '#c9332b' : '#4a4843'; g.font = '700 38px "IBM Plex Mono", monospace';
			g.fillText(tonight ? 'CE SOIR · 2026' : 'PREMIÈRE NUIT', ix, 906);
		}
		tex.needsUpdate = true;
	};

	const handTex = mkCanvasTex(768, 432, maxAniso), slotGhostTex = mkCanvasTex(512, 1012, maxAniso);
	const drawHandAndGhost = (card: NonNullable<GalleryState['current']>) => {
		const g = (handTex.image as HTMLCanvasElement).getContext('2d')!, w = 768, h = 432, pad = 18, ix = 42, maxW = w - ix * 2;
		g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, w, h);
		g.strokeStyle = '#141413'; g.lineWidth = 4; g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
		g.fillStyle = '#141413'; g.fillRect(pad, pad, w - pad * 2, 12);
		g.fillStyle = '#4a4843'; g.font = '600 24px "IBM Plex Mono", monospace';
		g.fillText(card.kind === 'reussite' ? "RÉUSSITE DE L'HUMANITÉ" : "NUIT DE L'INFO", ix, 70);
		g.textAlign = 'right'; g.fillStyle = '#c9332b'; g.fillText('À DATER', w - ix, 70); g.textAlign = 'left';
		g.fillStyle = '#a6894a'; g.fillRect(ix, 90, maxW, 2.5);
		g.fillStyle = '#141413'; g.font = '600 46px "EB Garamond Variable", Garamond, serif';
		wrapClamp(g, card.title, maxW, 3).forEach((ln, i) => g.fillText(ln, ix, 156 + i * 56));
		handTex.needsUpdate = true;

		const sg = (slotGhostTex.image as HTMLCanvasElement).getContext('2d')!;
		sg.clearRect(0, 0, 512, 1012);
		sg.save(); sg.globalAlpha = 0.35;
		sg.fillStyle = '#f5f0e6'; sg.fillRect(10, 10, 492, 992);
		sg.fillStyle = '#141413'; sg.font = '600 46px "EB Garamond Variable", Garamond, serif';
		wrapClamp(sg, card.title, 420, 4).forEach((ln, i) => sg.fillText(ln, 46, 200 + i * 58));
		sg.restore();
		sg.fillStyle = '#c9332b'; sg.fillRect(42, 660, 428, 108);
		sg.strokeStyle = '#f5f0e6'; sg.lineWidth = 3; sg.strokeRect(50, 668, 412, 92);
		sg.fillStyle = '#f5f0e6'; sg.font = '700 44px "IBM Plex Mono", monospace'; sg.textAlign = 'center';
		sg.fillText('Placer ici', 256, 728); sg.textAlign = 'left';
		slotGhostTex.needsUpdate = true;
	};

	type FrameObj = { root: THREE.Group; plaq: THREE.Group; tex: THREE.CanvasTexture; cartelMat: THREE.MeshBasicMaterial; wallPoolMat: THREE.MeshBasicMaterial; floorPoolMat: THREE.MeshBasicMaterial; dustMat: THREE.PointsMaterial; key: string; angle: number; targetAngle: number; lit: number; flash: number; crookSign: number; hiddenForFlight: boolean };
	const frames = new Map<string, FrameObj>();
	const darkTint = new THREE.Color(0x1e1a16), paperTint = new THREE.Color(0xf6f0e4), wrongTint = new THREE.Color(0xcfc2b8);
	const ensureFrame = (item: GalleryState['timeline'][number], targetAngle: number): FrameObj => {
		let f = frames.get(item.id);
		if (!f) {
			const tex = mkCanvasTex(768, 1024, maxAniso), root = new THREE.Group(), cartelMat = tm(new THREE.MeshBasicMaterial({ map: tex, color: 0x1e1a16 }));
			const wallPoolMat = addMat(spotTex, 0xf5e8cf, 0, true), floorPoolMat = addMat(radialTex, 0xf5e8cf, 0);
			const dustMat = tm(new THREE.PointsMaterial({ map: radialTex, color: 0xf5ebd6, size: 0.05, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
			const plaq = at(new THREE.Group(), 0, FRAME_Y, -(WALL_R - 0.08));
			plaq.add(new THREE.Mesh(frameBoxGeo, frameBoxMat), at(new THREE.LineSegments(frameTrimGeo, frameTrimMat), 0, 0, 0.03), at(new THREE.Mesh(cartelGeo, cartelMat), 0, 0, 0.029));
			const dustPts = new THREE.Points(coneDustGeo, dustMat), hash = [...item.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
			dustPts.position.y = (hash % 5) * 0.06;
			root.add(at(new THREE.Mesh(wallPoolGeo, wallPoolMat), 0, 0.15, 0), at(new THREE.Mesh(floorPoolGeo, floorPoolMat), 0, 0.008, -(WALL_R - 1.15), -Math.PI / 2), dustPts, plaq);
			scene.add(root);
			f = { root, plaq, tex, cartelMat, wallPoolMat, floorPoolMat, dustMat, key: '', angle: targetAngle, targetAngle, lit: 0, flash: 0, crookSign: hash % 2 ? 1 : -1, hiddenForFlight: false };
			frames.set(item.id, f);
		}
		f.targetAngle = targetAngle;
		const nextKey = `${item.year}|${item.title}|${item.kind}|${item.verdict}|${fontsReady}`;
		if (f.key !== nextKey) ((f.key = nextKey), drawFrameTex(f.tex, item));
		return f;
	};

	const handGroup = new THREE.Group(), handFaceMat = tm(new THREE.MeshBasicMaterial({ map: handTex, color: 0xf5f0e6 }));
	let handKey = '';
	const inkW = HAND_W - 0.06, inkBarMat = tm(new THREE.MeshBasicMaterial({ color: 0x141413 }));
	const inkTrack = at(new THREE.Mesh(tg(new THREE.PlaneGeometry(inkW, 0.018)), tm(new THREE.MeshBasicMaterial({ color: 0xd8d0c0 }))), 0, -HAND_H / 2 + 0.03, 0.014);
	const inkBar = at(new THREE.Mesh(tg(new THREE.PlaneGeometry(inkW, 0.018).translate(inkW / 2, 0, 0)), inkBarMat), -inkW / 2, -HAND_H / 2 + 0.03, 0.016);
	handGroup.add(new THREE.Mesh(tg(new THREE.BoxGeometry(HAND_W + 0.026, HAND_H + 0.026, 0.018)), frameBoxMat), at(new THREE.Mesh(tg(new THREE.PlaneGeometry(HAND_W, HAND_H)), handFaceMat), 0, 0, 0.011), inkTrack, inkBar);
	scene.add(handGroup);

	const slotLineGeo = tg(rectSegmentsGeo(SLOT_W, SLOT_H)), slotGhostGeo = tg(new THREE.PlaneGeometry(SLOT_W - 0.02, SLOT_H - 0.02));
	const slotHitGeo = tg(new THREE.PlaneGeometry(1.08, FRAME_H)), hitMat = tm(new THREE.MeshBasicMaterial({ visible: false }));
	const slots = Array.from({ length: 9 }, (_, i) => {
		const root = new THREE.Group(), box = at(new THREE.Group(), 0, FRAME_Y, -(WALL_R - 0.1));
		const lineMat = tm(new THREE.LineDashedMaterial({ color: 0xc9332b, dashSize: 0.075, gapSize: 0.05, transparent: true, opacity: 0.65, depthWrite: false }));
		const dash = new THREE.LineSegments(slotLineGeo, lineMat); dash.computeLineDistances();
		const ghostMat = tm(new THREE.MeshBasicMaterial({ map: slotGhostTex, transparent: true, opacity: 0, depthWrite: false }));
		const ghost = at(new THREE.Mesh(slotGhostGeo, ghostMat), 0, 0, 0.004); ghost.visible = false;
		const hit = new THREE.Mesh(slotHitGeo, hitMat); hit.userData.gap = i + 1;
		box.add(dash, ghost, hit); root.add(box); root.visible = false; scene.add(root);
		return { root, box, lineMat, ghost, ghostMat, hit, angle: 0, targetAngle: 0, hover: 0 };
	});

	let curState: GalleryState = { timeline: [], current: null, remaining: 1, alive: 7, pending: false, lastId: null, lastOk: null, chosenGap: null, done: false };
	let prevAlive = 7, prevLastId: string | null = null, prevCount = 0, hoveredGap: number | null = null;
	type Flight = { id: string; ok: boolean; t: number; startPos: THREE.Vector3; startQuat: THREE.Quaternion; wrongAngle: number | null; trueIdx: number; count: number; settled: boolean };
	let flight: Flight | null = null;
	let camZ = -2.3, yaw = 0, yawVel = 0, autoYaw: number | null = 0, introT = 0, elapsed = 0, corrTheta = 0.36;

	const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
	const tmpV = new THREE.Vector3(), midPos = new THREE.Vector3(), truePos = new THREE.Vector3();
	const midQ = new THREE.Quaternion(), trueQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0, 0));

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
			if (captured || e.pointerType === 'mouse') { const dYaw = -(dx / Math.max(300, canvas.clientWidth)) * 1.25; yaw += dYaw; yawVel = (dYaw / dtMs) * 1000; }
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
		outPos.set((WALL_R - 0.06) * Math.sin(theta), FRAME_Y, -(WALL_R - 0.06) * Math.cos(theta)), outQ.setFromEuler(tmpE.set(0, -theta, rotZ))
	);
	const aimYawAt = (theta: number, count: number) => {
		const aspect = camera.aspect || 1, mobile = aspect < 1.05, [lo, hi] = yawBounds(count, camZ, mobile);
		autoYaw = clamp(mobile ? theta : lookAngle(theta, camZ) * 0.2, lo, hi);
	};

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
		if (newPlacement && flight) {
			const pf = frames.get(flight.id);
			if (pf) ((pf.hiddenForFlight = false), (pf.lit = 1));
			flight = null;
		}

		s.timeline.forEach((item, i) => {
			const ang = frameAngle(i, count), f = ensureFrame(item, ang);
			if (prevCount === 0) f.angle = ang;
			if (newPlacement && item.id === s.lastId) {
				aimYawAt(ang, count);
				if (paused) ((f.hiddenForFlight = false), (f.lit = 1));
				else {
					f.hiddenForFlight = true; f.lit = 0;
					const wrongAng = !s.lastOk && s.chosenGap !== null ? gapAngle(s.chosenGap, Math.max(2, count - 1)) : null;
					const sp = tmpV.set(0, -0.355, -1.4).applyQuaternion(camera.quaternion).add(camera.position).clone();
					const sq = camera.quaternion.clone().multiply(tiltQ);
					flight = { id: item.id, ok: Boolean(s.lastOk), t: 0, startPos: sp, startQuat: sq, wrongAngle: wrongAng, trueIdx: i, count, settled: false };
				}
			}
		});
		prevCount = count;
		for (let g = 1; g < count; g++) { const sl = slots[g - 1]; if (sl) ((sl.targetAngle = gapAngle(g, count)), wasEmpty && (sl.angle = sl.targetAngle)); }
		if (s.current) { const hk = `${s.current.id}|${fontsReady}`; if (hk !== handKey) ((handKey = hk), drawHandAndGhost(s.current)); }
		if (wasEmpty && count > 0) ((camZ = fitCameraZ(count, camera.aspect || 1)), stepFrame(performance.now()));
	};
	document.fonts?.ready.then(() => { fontsReady = true; syncState(curState); });

	let raf = 0, paused = false, disposed = false, lastNow = performance.now();
	function stepFrame(now: number) {
		const dt = clamp((now - lastNow) / 1000, 0.001, 0.1);
		lastNow = now; elapsed += dt; introT = Math.min(3.4, introT + dt);

		const count = Math.max(2, curState.timeline.length), aspect = camera.aspect || 1, mobile = aspect < 1.05;
		const targetZ = fitCameraZ(count, aspect);
		camZ = lerp(camZ, targetZ, Math.min(1, dt * 5));
		const iu = clamp(introT / 2.5, 0, 1), smooth = iu * iu * (3 - 2 * iu), glideBack = (1 - smooth) * 5.4;

		if ((doorway.visible = introT < 2.55)) {
			doorway.position.z = targetZ;
			const fade = clamp(introT / 0.25, 0, 1) * (introT > 1.85 ? clamp(1 - (introT - 1.85) / 0.7, 0, 1) : 1);
			doorLineMat.opacity = 0.95 * fade; doorBrassMat.opacity = 0.85 * fade;
		}

		const [minYaw, maxYaw] = yawBounds(count, camZ, mobile);
		if (autoYaw !== null) yaw = lerp(yaw, clamp(autoYaw, minYaw, maxYaw), Math.min(1, dt * 5.5));
		else if (!isDown) ((yaw += yawVel * dt), (yawVel *= Math.exp(-5.5 * dt)));
		yaw = clamp(yaw, minYaw, maxYaw);

		if (mobile) {
			const rCam = WALL_R - wallDistance(aspect);
			at(camera, rCam * Math.sin(yaw), EYE_Y, -rCam * Math.cos(yaw) + glideBack, 0, -yaw);
			fog.near = wallDistance(aspect) + glideBack + 1.8; fog.far = fog.near + 14;
		} else {
			at(camera, 0, EYE_Y, camZ + glideBack, 0, -yaw);
			fog.near = WALL_R + camZ + glideBack + 1.8; fog.far = fog.near + 15;
		}
		camera.updateMatrixWorld();

		corrTheta = lerp(corrTheta, frameAngle(count - 1, count) + STEP_RAD * 1.05, Math.min(1, dt * 7));
		corridor.rotation.y = -corrTheta; leftWall.rotation.y = -(corrTheta - 0.1); rightWall.rotation.y = -(corrTheta + 0.1);

		for (const l of lamps) {
			l.halo.quaternion.copy(camera.quaternion);
			const corrGate = clamp((introT - (1.45 + l.idx * 0.08)) / 0.35, 0, 1);
			let lv = l.mode === 'dead' ? 0 : 1;
			if (l.mode === 'flicker') { l.timer += dt; lv = l.timer > 0.85 ? ((l.mode = 'dead'), 0) : Math.sin(l.timer * 58) * Math.cos(l.timer * 23) > 0.1 ? 0.85 : 0.06; }
			l.bulbMat.color.setHex(l.mode === 'dead' || corrGate < 0.05 ? 0x1a1714 : l.mode === 'flicker' ? (lv > 0.2 ? 0xffb088 : 0xc9332b) : 0xfff3d6);
			l.haloMat.opacity = 0.58 * lv * corrGate; l.poolMat.opacity = 0.22 * lv * corrGate;
		}

		curState.timeline.forEach((item, idx) => {
			const f = frames.get(item.id);
			if (!f) return;
			if (flight?.id !== item.id) f.hiddenForFlight = false;
			f.angle = lerp(f.angle, f.targetAngle, Math.min(1, dt * 8));
			f.root.rotation.y = -f.angle; f.plaq.visible = !f.hiddenForFlight;
			const gate = idx === 0 ? clamp((introT - 0.55) / 0.32, 0, 1) : item.year === 2026 && item.verdict === undefined ? clamp((introT - 1.15) / 0.32, 0, 1) : 1;
			f.lit = lerp(f.lit, f.hiddenForFlight ? 0 : gate, Math.min(1, dt * 9));
			f.flash = Math.max(0, f.flash - dt * 2.2);
			const wrong = item.verdict === false, col = wrong ? 0xc9332b : 0xf2e4ca;
			f.plaq.rotation.z = lerp(f.plaq.rotation.z, wrong ? f.crookSign * ((4 * Math.PI) / 180) : 0, Math.min(1, dt * 8));
			f.wallPoolMat.color.setHex(col); f.floorPoolMat.color.setHex(col); f.dustMat.color.setHex(col);
			f.wallPoolMat.opacity = ((wrong ? 0.62 : 0.9) + f.flash * 0.35) * f.lit;
			f.floorPoolMat.opacity = (wrong ? 0.22 : 0.28) * f.lit;
			f.dustMat.opacity = (wrong ? 0.28 : 0.55) * f.lit;
			if (f.flash > 0.55 && !wrong) f.cartelMat.color.setHex(0x141413);
			else f.cartelMat.color.copy(darkTint).lerp(wrong ? wrongTint : paperTint, f.lit);
		});

		const showSlots = !curState.pending && !curState.done && curState.current !== null && introT > 1.55, slotIntro = clamp((introT - 1.55) / 0.45, 0, 1);
		for (let i = 0; i < slots.length; i++) {
			const sl = slots[i];
			if (!(sl.root.visible = showSlots && i < count - 1)) continue;
			sl.angle = lerp(sl.angle, sl.targetAngle, Math.min(1, dt * 8)); sl.root.rotation.y = -sl.angle;
			sl.hover = lerp(sl.hover, hoveredGap === i + 1 ? 1 : 0, Math.min(1, dt * 12));
			sl.lineMat.opacity = (0.58 + 0.42 * sl.hover) * slotIntro;
			sl.ghost.visible = sl.hover > 0.01; sl.ghostMat.opacity = sl.hover;
			sl.box.scale.set(1 + 0.08 * sl.hover, 1 + 0.08 * sl.hover, 1); sl.box.position.z = -(WALL_R - 0.1 - 0.12 * sl.hover);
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
					handGroup.quaternion.copy(midQ); handFaceMat.color.setHex(0xf2b8b2); aimYawAt(trueAng, flight.count);
				} else {
					const k = Math.min(1, (u - 0.56) / 0.38), ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
					handGroup.position.lerpVectors(midPos, truePos, ease).setZ(handGroup.position.z + Math.sin(k * Math.PI) * 0.6);
					handGroup.quaternion.slerpQuaternions(midQ, trueQ, ease); handGroup.scale.set(lerp(1.55, FRAME_W / HAND_W, ease), lerp(1.55, FRAME_H / HAND_H, ease), 1);
					if (k >= 1) settle(false);
				}
			}
			if (u >= 1) ((flight = null), handFaceMat.color.setHex(0xf5f0e6));
		} else if (curState.current && !curState.done && !curState.pending) {
			const rise = 1 - Math.pow(1 - clamp((introT - 1.85) / 0.55, 0, 1), 3), sc = mobile ? 0.8 : 0.86;
			handGroup.visible = rise > 0.01; handGroup.scale.set(sc, sc, 1);
			tmpV.set(0, -0.355 - (1 - rise) * 0.28 + Math.sin(elapsed * 2.1) * 0.005, -1.4);
			handGroup.position.copy(tmpV.applyQuaternion(camera.quaternion).add(camera.position));
			handGroup.quaternion.copy(camera.quaternion).multiply(tiltQ);
			inkTrack.visible = inkBar.visible = true;
			const rem = clamp(curState.remaining, 0.001, 1);
			inkBar.scale.x = rem; inkBarMat.color.setHex(rem < 0.3 ? 0xc9332b : 0x141413);
		} else handGroup.visible = false;

		const dp = coneDustGeo.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < CONE_MOTES; i++) {
			const y = dp.getY(i) + dt * 0.04;
			dp.setY(i, y > 3.75 ? 0.85 : y);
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
