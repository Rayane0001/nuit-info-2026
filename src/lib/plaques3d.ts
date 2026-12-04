import * as THREE from 'three';

export type Plaque = { year: number; title: string | null };

const PW = 1.5, PH = 0.92, GAP_X = 0.26, GAP_Y = 0.3, R = 14, FOV = 40;
const REVEAL_S = 2.2;
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** The column count that makes the plaques largest for this screen shape. */
export const columnsFor = (aspect: number, count: number) =>
	Math.max(2, Math.min(10, Math.round(Math.sqrt((count * aspect * (PH + GAP_Y)) / (PW + GAP_X)))));

/** Plaque i on a wall curved around the viewer: cols across, rows top-down, the last row centred, the grid centred on the origin. */
export function plaqueSlot(i: number, cols: number, count: number) {
	const rows = Math.ceil(count / cols), r = Math.floor(i / cols), inRow = Math.min(cols, count - r * cols);
	const theta = (((i % cols) - (inRow - 1) / 2) * (PW + GAP_X)) / R;
	return { x: R * Math.sin(theta), y: ((rows - 1) / 2 - r) * (PH + GAP_Y), z: R - R * Math.cos(theta), ry: -theta };
}

/** Camera distance so the whole grid, curved edges included, fits the view with a margin. */
export function fitDistance(cols: number, count: number, aspect: number) {
	const rows = Math.ceil(count / cols), tanV = Math.tan((FOV * Math.PI) / 360), edge = plaqueSlot(0, cols, count);
	const halfW = Math.abs(edge.x) + PW / 2;
	return Math.max(((rows * (PH + GAP_Y)) / 2) / tanV, halfW / (tanV * aspect) + edge.z) * 1.2;
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
	const lines: string[] = [];
	for (const word of text.split(/\s+/)) {
		const last = lines.at(-1);
		if (last !== undefined && g.measureText(`${last} ${word}`).width <= maxW) lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	if (lines.length > maxLines) lines.splice(maxLines - 1, Infinity, `${lines[maxLines - 1]}…`);
	return lines;
}

function drawPlaque(p: Plaque): HTMLCanvasElement {
	const cv = Object.assign(document.createElement('canvas'), { width: 1536, height: 944 }), g = cv.getContext('2d')!;
	g.scale(2, 2); // drawn at 2× so the plaque text stays sharp close up and on dense screens
	const engraved = p.title !== null;
	g.fillStyle = engraved ? '#f5f0e6' : '#231e17';
	g.fillRect(0, 0, 768, 472);
	g.strokeStyle = engraved ? '#141413' : '#a6894a';
	g.lineWidth = 6; g.strokeRect(18, 18, 732, 436);
	g.lineWidth = 2; g.strokeRect(32, 32, 704, 408);
	g.fillStyle = engraved ? '#141413' : '#a6894a';
	g.font = '700 132px "IBM Plex Mono", monospace';
	g.fillText(String(p.year), 60, 172);
	if (!engraved) {
		g.font = '600 48px "IBM Plex Mono", monospace';
		g.fillStyle = '#8a7548';
		g.fillText('PLAQUE VIERGE', 64, 252);
		return cv;
	}
	g.font = '500 62px "EB Garamond Variable", Garamond, serif';
	wrap(g, p.title!, 650, 3).forEach((line, i) => g.fillText(line, 62, 254 + i * 64));
	// The visitor's own seal, stamped slightly askew like a real one.
	g.save(); g.translate(640, 112); g.rotate(-0.2);
	g.strokeStyle = g.fillStyle = '#c9332b';
	g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 66, 0, Math.PI * 2); g.stroke();
	g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 54, 0, Math.PI * 2); g.stroke();
	g.font = '700 30px "IBM Plex Mono", monospace'; g.textAlign = 'center';
	g.fillText('GRAVÉ', 0, 10);
	g.restore();
	return cv;
}

export function createPlaques(canvas: HTMLCanvasElement, plaques: Plaque[]) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x0c0a08);
	scene.fog = new THREE.Fog(0x0c0a08, 12, 30);
	const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);

	const disposables: { dispose(): void }[] = [];
	const keep = <T extends { dispose(): void }>(d: T): T => (disposables.push(d), d);

	const glowCv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), gg = glowCv.getContext('2d')!;
	const grad = gg.createRadialGradient(64, 64, 2, 64, 64, 64);
	for (const [s, a] of [[0, 1], [0.4, 0.55], [0.75, 0.15], [1, 0]] as const) grad.addColorStop(s, `rgba(255,255,255,${a})`);
	gg.fillStyle = grad; gg.fillRect(0, 0, 128, 128);
	const glowTex = keep(new THREE.CanvasTexture(glowCv));

	const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(80, 40)), keep(new THREE.MeshBasicMaterial({ color: 0x15120e })));
	wall.position.z = -1.2;
	scene.add(wall);

	const boxGeo = keep(new THREE.BoxGeometry(PW, PH, 0.07)), poolGeo = keep(new THREE.PlaneGeometry(PW * 2.4, PH * 2.6));
	const edgeMat = keep(new THREE.MeshBasicMaterial({ color: 0x5c4a2a }));
	const items = plaques.map((p) => {
		const tex = keep(new THREE.CanvasTexture(drawPlaque(p)));
		tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
		const face = keep(new THREE.MeshBasicMaterial({ map: tex, color: 0x000000 }));
		const mesh = new THREE.Mesh(boxGeo, [edgeMat, edgeMat, edgeMat, edgeMat, face, edgeMat]);
		const pool = new THREE.Mesh(poolGeo, keep(new THREE.MeshBasicMaterial({ map: glowTex, color: p.title ? 0xffe2b0 : 0x8a7650, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
		pool.position.z = -1.15;
		scene.add(mesh, pool);
		return { p, mesh, face, pool, tex };
	});
	// Year order for the blank ones, then the visitor's engravings last, with a flash.
	const blanks = items.filter((it) => !it.p.title), engraved = items.filter((it) => it.p.title);
	const startAt = new Map([...blanks.map((it, i) => [it, 0.35 + i * 0.06] as const), ...engraved.map((it, i) => [it, 1.45 + i * 0.25] as const)]);

	let cols = 0, dist = 10;
	function layout() {
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		cols = columnsFor(camera.aspect, items.length);
		dist = fitDistance(cols, items.length, camera.aspect);
		items.forEach(({ mesh, pool }, i) => {
			const s = plaqueSlot(i, cols, items.length);
			mesh.position.set(s.x, s.y, s.z);
			mesh.rotation.y = s.ry;
			pool.position.set(s.x, s.y + 0.12, s.z - 0.08);
			pool.rotation.y = s.ry;
		});
	}
	const ro = new ResizeObserver(layout);
	ro.observe(canvas);

	const fine = matchMedia('(pointer: fine)').matches;
	const pointer = { x: 0, y: 0 };
	const onMove = (e: PointerEvent) => {
		const r = canvas.getBoundingClientRect();
		pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
		pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
	};
	if (fine) canvas.addEventListener('pointermove', onMove);

	// Paused until the wall scrolls into view, so the reveal plays for the visitor, not off-screen.
	let t0 = 0, raf = 0, paused = true, ready = false;
	const color = new THREE.Color();
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (!ready || paused || !cols) return;
		t0 ||= now;
		const t = (now - t0) / 1000;
		const k = ease(t / REVEAL_S);
		camera.position.set(Math.sin(t * 0.12) * 0.25 + pointer.x * 0.5, Math.sin(t * 0.09) * 0.12 - pointer.y * 0.3, dist * (1.55 - 0.55 * k));
		camera.lookAt(0, 0, 0);
		for (const it of items) {
			const lit = ease((t - startAt.get(it)!) / 0.5);
			// Engraved plaques overshoot to a bright flash, then settle; blank ones stay dim brass.
			const flash = it.p.title ? 1 + 0.6 * Math.max(0, 1 - (t - startAt.get(it)! - 0.5) / 0.8) * lit : 1;
			const level = it.p.title ? lit * flash : 0.12 + lit * 0.5;
			it.face.color.copy(color.setScalar(Math.min(1.4, level)));
			(it.pool.material as THREE.MeshBasicMaterial).opacity = it.p.title ? lit * flash * 0.55 : lit * 0.08;
		}
		renderer.render(scene, camera);
	}
	raf = requestAnimationFrame(frame);
	document.fonts.ready.then(() => {
		for (const it of items) (it.tex.image = drawPlaque(it.p)), (it.tex.needsUpdate = true);
		ready = true;
	});

	return {
		setPaused(p: boolean) {
			paused = p;
		},
		dispose() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			canvas.removeEventListener('pointermove', onMove);
			for (const d of disposables) d.dispose();
			renderer.dispose();
		}
	};
}
