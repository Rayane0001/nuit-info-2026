import * as THREE from 'three';
import { BRASS, FLOOR, LAMP, NEON, PAPER, WALL, block, glow, inked, matte, sign } from './matiere.ts';
import { blackjack, course, machine, roulette } from './meubles.ts';

export * from './matiere.ts';
export { pocketAngle } from './meubles.ts';

function room() {
	const g = new THREE.Group();
	const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), matte(FLOOR));
	floor.rotation.x = -Math.PI / 2;
	const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.8), glow(PAPER, 1.02));
	door.position.set(-5.99, 1.4, 3.6);
	door.rotation.y = Math.PI / 2;
	const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0.1 }));
	spill.rotation.x = -Math.PI / 2;
	spill.position.set(-4.7, 0.02, 3.6);
	g.add(floor, inked(block(0.2, 4, 12.2, -6.1, 2, -0.1, matte(WALL))), inked(block(12, 4, 0.2, 0, 2, -6.1, matte(WALL))), door, spill);

	// A line of neon where each wall meets the floor.
	g.add(block(12, 0.05, 0.05, 0, 0.05, -5.96, glow(NEON, 1.5)), block(0.05, 0.05, 12, -5.96, 0.05, 0, glow(NEON, 1.5)));

	g.add(new THREE.AmbientLight(0xfff0dc, 1.5));
	const key = new THREE.DirectionalLight(LAMP, 1.5);
	key.position.set(4, 10, 6);
	g.add(key);
	// Three pools of lamp light, one per table: no shadows, so they cost almost nothing.
	// The two side pools hang where the visitor never stands right under them: paper lit past white would bloom.
	for (const [x, y, z, power] of [[1.3, 2.6, 1.3, 22], [3.3, 3, -3.6, 15], [-4.9, 2.6, -1.5, 15]]) {
		const light = new THREE.PointLight(LAMP, power, 8, 2);
		light.position.set(x, y, z);
		g.add(light);
	}
	// What the overview looks through, and a visitor standing inside must see: two walls, the ceiling and its lamps.
	const shell = new THREE.Group();
	const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 12.4), matte(0x161514));
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = 4;
	const beams = new THREE.GridHelper(12, 6, PAPER, PAPER);
	beams.position.y = 3.99;
	Object.assign(beams.material, { transparent: true, opacity: 0.07 });
	shell.add(ceiling, beams, inked(block(0.2, 4, 12.2, 6.1, 2, 0.1, matte(WALL))), inked(block(12.4, 4, 0.2, 0, 2, 6.1, matte(WALL))));
	shell.add(block(12, 0.05, 0.05, 0, 0.05, 5.96, glow(NEON, 1.5)), block(0.05, 0.05, 12, 5.96, 0.05, 0, glow(NEON, 1.5)));
	const lamp = new THREE.CircleGeometry(0.3, 24);
	for (const x of [-3.6, 0, 3.6]) {
		for (const z of [-3.6, 0, 3.6]) {
			const m = new THREE.Mesh(lamp, glow(LAMP, 1.2));
			m.rotation.x = Math.PI / 2;
			m.position.set(x, 3.97, z);
			shell.add(m);
		}
	}
	// The museum's frames, hung empty on the two near walls, each over its brass plate.
	for (const z of [-3.4, -1.2, 3.4]) shell.add(inked(block(0.05, 1.2, 0.9, 5.97, 1.8, z, matte(0x1f1d1b))), block(0.03, 0.09, 0.4, 5.97, 1.02, z, matte(BRASS)));
	for (const x of [-3.5, 3.5]) shell.add(inked(block(0.9, 1.2, 0.05, x, 1.8, 5.97, matte(0x1f1d1b))), block(0.4, 0.09, 0.03, x, 1.02, 5.97, matte(BRASS)));
	g.add(shell);
	return { g, shell, door, floor };
}

export function decor() {
	const root = new THREE.Group();
	const hall = room();
	const tables = { roulette: roulette(), machine: machine(), course: course(), blackjack: blackjack() };
	const signs = [
		Object.assign(sign('BLACKJACK', 3.4), { at: [-1.5, 3.2, -5.98, 0] }),
		Object.assign(sign('JACKPOT', 3), { at: [2.6, 3.3, -5.98, 0] }),
		Object.assign(sign('COURSE DES PARIS', 4.3), { at: [-5.98, 3.2, -1.5, Math.PI / 2] }),
		Object.assign(sign('COULOIR', 4.3), { at: [-5.98, 3.15, 3.6, Math.PI / 2] }),
		Object.assign(sign('FAITES VOS JEUX', 4.3), { at: [0, 3.2, 5.98, Math.PI] }),
		Object.assign(sign('ZÉRO ARGENT RÉEL', 4.3), { at: [5.98, 3.2, 0, -Math.PI / 2] })
	];
	for (const s of signs) {
		s.position.set(s.at[0], s.at[1], s.at[2]);
		s.rotation.y = s.at[3];
		s.raycast = () => {};
	}
	root.add(hall.g, tables.roulette.g, tables.machine.g, tables.course.g, tables.blackjack.g, ...signs.slice(0, 4));
	hall.shell.add(...signs.slice(4));
	return { root, signs, shell: hall.shell, door: hall.door, floor: hall.floor, ...tables };
}
