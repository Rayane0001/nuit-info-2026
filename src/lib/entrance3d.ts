import * as THREE from 'three';
import { createInkPass } from '#lib/inkpass.ts';
import { drawRadial, drawSpot } from '#lib/gallery-textures.ts';
import { dissolve } from '#lib/dissolve.ts';

export const LAMPS = 7;
/** Where lamp i hangs: alternating sides, receding into the 2046 corridor behind the doorway. */
export const lampSpot = (i: number): [number, number, number] => [(i % 2 ? 0.32 : -0.32), 1.55 - i * 0.04, -2.2 - i * 1.6];

/** The museum doorway at night, drawn in ink, with the seven lamps of 2046 inside. */
export function createEntrance(canvas: HTMLCanvasElement) {
	const coarse = matchMedia('(pointer: coarse)').matches;
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	const ink = createInkPass(renderer, coarse);
	const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
	scene.background = new THREE.Color(0x0c0a08);
	scene.fog = new THREE.Fog(0x0c0a08, 6, 16);
	const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [], texs: THREE.Texture[] = [];
	const tg = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
	const tm = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
	const tex = (w: number, h: number, draw: (cv: HTMLCanvasElement) => void) => {
		const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
		draw(cv);
		const t = new THREE.CanvasTexture(cv);
		texs.push(t);
		return t;
	};
	const radial = tex(128, 128, drawRadial), spot = tex(256, 512, drawSpot);
	const glow = (map: THREE.Texture, color: number, opacity: number) =>
		tm(new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
	const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
		const o = new THREE.Mesh(tg(g), m);
		o.position.set(x, y, z);
		o.rotation.x = rx;
		scene.add(o);
		return o;
	};

	// Foyer: floor, the wall pierced by the doorway, and the corridor beyond.
	const wall = tm(new THREE.MeshBasicMaterial({ color: 0x1a1713 })), dark = tm(new THREE.MeshBasicMaterial({ color: 0x100e0c, side: THREE.DoubleSide }));
	mesh(new THREE.PlaneGeometry(30, 30), tm(new THREE.MeshBasicMaterial({ color: 0x13110e })), 0, 0, 0, -Math.PI / 2);
	for (const x of [-3.6, 3.6]) mesh(new THREE.PlaneGeometry(6, 6), wall, x, 3, 0);
	mesh(new THREE.PlaneGeometry(1.2, 3.4), wall, 0, 4.3, 0);
	const corrL = 12;
	for (const x of [-0.6, 0.6]) {
		const side = mesh(new THREE.PlaneGeometry(corrL, 2.6), dark, x, 1.3, -corrL / 2);
		side.rotation.y = Math.PI / 2;
	}
	mesh(new THREE.PlaneGeometry(1.2, corrL), dark, 0, 2.6, -corrL / 2, Math.PI / 2);
	// The doorway outline in paper-white ink, the threshold in brass.
	const door = new THREE.LineSegments(tg(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 2.6, 0.3))), tm(new THREE.LineBasicMaterial({ color: 0xefe5d0 })));
	door.position.set(0, 1.3, 0);
	scene.add(door);
	mesh(new THREE.PlaneGeometry(1.2, 0.05), tm(new THREE.MeshBasicMaterial({ color: 0xa6894a })), 0, 0.012, 0.16, -Math.PI / 2);

	// Warm light leaking out of the doorway onto the foyer floor, and a framing beam above it.
	const spill = glow(radial, 0xf5e3be, 0.5), beam = glow(spot, 0xf5e8cf, 0.55);
	mesh(new THREE.PlaneGeometry(3.4, 4.6), spill, 0, 0.01, 1.8, -Math.PI / 2);
	mesh(new THREE.PlaneGeometry(2.4, 4.4), beam, 0, 2.6, 0.02);

	// The seven memories of 2046: bulbs, halos and pools that burn away when one is lost.
	const vermilion = new THREE.Color(0xc9332b), bulbGeo = tg(new THREE.SphereGeometry(0.045, 12, 8));
	const lamps = Array.from({ length: LAMPS }, (_, i) => {
		const [x, y, z] = lampSpot(i);
		const bulb = tm(new THREE.MeshBasicMaterial({ color: 0xfff3d6 })), halo = glow(radial, 0xf5e3be, 0.8), pool = glow(radial, 0xf5e3be, 0.45);
		const cord = new THREE.Line(tg(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 2.6, z), new THREE.Vector3(x, y, z)])), tm(new THREE.LineBasicMaterial({ color: 0x3a332a })));
		scene.add(cord);
		mesh(bulbGeo, bulb, x, y, z);
		mesh(new THREE.PlaneGeometry(0.7, 0.7), halo, x, y, z + 0.01);
		mesh(new THREE.PlaneGeometry(1.1, 1.1), pool, x, 0.01, z, -Math.PI / 2);
		return { bulb, halo, pool, burn: [dissolve(halo, vermilion), dissolve(pool, vermilion)], phase: i * 1.7, burning: -1 };
	});

	// Dust motes drifting in the doorway's light.
	const dustGeo = tg(new THREE.BufferGeometry()), n = coarse ? 70 : 140;
	dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => (k % 3 === 0 ? (Math.random() - 0.5) * 1.8 : k % 3 === 1 ? Math.random() * 2.6 : Math.random() * 3)), 3));
	const dust = new THREE.Points(dustGeo, tm(new THREE.PointsMaterial({ map: radial, color: 0xf5ebd6, size: 0.035, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })));
	scene.add(dust);

	const resize = () => {
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		ink.setSize();
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
	};
	const ro = new ResizeObserver(resize);
	ro.observe(canvas);
	resize();

	let lit = LAMPS, paused = false, raf = 0, last = performance.now(), t = 0;
	const frame = (now: number) => {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		if (paused) return;
		t += dt;
		// A very slow push-in towards the doorway, eased so it settles rather than stops.
		const k = 1 - Math.exp(-t / 14);
		camera.position.set(Math.sin(t * 0.15) * 0.25, 1.55, 7.5 - k * 2.6);
		camera.lookAt(0, 1.35, -3);
		dust.rotation.y = t * 0.02;
		dust.position.y = Math.sin(t * 0.3) * 0.05;
		lamps.forEach((l, i) => {
			const flicker = 0.88 + 0.12 * Math.sin(t * 7 + l.phase) * Math.sin(t * 2.3 + l.phase);
			if (i < lit) l.halo.opacity = 0.8 * flicker;
			else if (l.burning >= 0) {
				l.burning += dt;
				const p = Math.min(1.1, l.burning / 1.2);
				for (const b of l.burn) b.value = p;
				l.bulb.color.setHex(0x2a241d);
			}
		});
		ink.render(scene, camera);
	};
	raf = requestAnimationFrame(frame);

	return {
		/** Lamps past `count` burn away once; it never relights them, memories do not come back. */
		update(count: number) {
			lit = Math.max(0, Math.min(LAMPS, count));
			lamps.forEach((l, i) => i >= lit && l.burning < 0 && (l.burning = 0));
		},
		setPaused(p: boolean) {
			paused = p;
			last = performance.now();
		},
		dispose() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			ink.dispose();
			for (const x of [...geos, ...mats, ...texs]) x.dispose();
			renderer.dispose();
		}
	};
}
