<script lang="ts" module>
	import type { Hit, Lieu } from './plan.ts';
	import type { Salle } from './salle.ts';

	export type SceneProps = {
		reduced: boolean;
		/** The visitor walks the room in first or third person: the mouse is theirs to look around with. */
		libre: boolean;
		onchip: (value: number) => void;
		onready: (salle: Salle) => void;
		/** A click or tap on something in the room; `aimed` when it was looked at, the mouse being taken. */
		onpick: (hit: Hit | null, aimed: boolean) => void;
		onnear: (lieu: Lieu | null) => void;
		onuse: () => void;
		onview: () => void;
		onleave: () => void;
		onlock: (locked: boolean) => void;
		onlost: () => void;
	};
</script>

<script lang="ts">
	import { useTask, useThrelte } from '@threlte/core';
	import { onDestroy, untrack } from 'svelte';
	import { Vector2 } from 'three';
	import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
	import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
	import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
	import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
	import { createCommande } from './commande.ts';
	import { createSalle } from './salle.ts';

	let { reduced, libre, onchip, onready, onpick, onnear, onuse, onview, onleave, onlock, onlost }: SceneProps = $props();
	const { scene, renderer, autoRender, renderStage } = useThrelte();
	const canvas = renderer.domElement;

	const salle = createSalle({ reduced: untrack(() => reduced), onchip: (value) => onchip(value), onnear: (lieu) => onnear(lieu) });
	scene.add(salle.root);
	// A browser hands the mouse over only on a click or a key press: every one of them, while walking, takes it back.
	const fine = matchMedia('(pointer: fine)').matches;
	const take = () => libre && fine && commande.lock();
	const commande = createCommande(canvas, { use: () => onuse(), view: () => onview(), leave: () => onleave(), lock: (locked) => onlock(locked), gesture: take });

	// The room is walked with the keyboard from the canvas itself; every action also exists as a button of the page.
	canvas.tabIndex = 0;
	canvas.setAttribute('role', 'application');
	canvas.setAttribute('aria-label', 'Salle en 3D. Z, Q, S, D ou les flèches pour marcher, E pour jouer, V pour changer de vue, Échap pour quitter une table. Tout se joue aussi avec les boutons de la page.');

	// Only what is brighter than paper white blooms: the neons, the bulbs, the jetons in flight.
	autoRender.set(false);
	const composer = new EffectComposer(renderer as import('three').WebGLRenderer);
	const pass = new RenderPass(scene, salle.camera);
	const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.9, 0.6, 1);
	composer.addPass(pass);
	composer.addPass(bloom);
	composer.addPass(new OutputPass());

	let [width, height] = [0, 0];
	let [frames, since] = [0, 0];
	useTask((dt) => {
		if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
			[width, height] = [canvas.clientWidth, canvas.clientHeight];
			if (!width || !height) return;
			composer.setPixelRatio(renderer.getPixelRatio());
			composer.setSize(width, height);
			salle.resize(width, height);
		}
		// At a table the cursor is needed again, for the lever, the pockets and the page.
		if (commande.locked && !libre) commande.unlock();
		salle.update(dt, commande.read());
		// A device that cannot hold 40 images a second gives up the glow, not the game.
		frames++;
		since += dt;
		if (bloom.enabled && since > 3) {
			if (frames / since < 40) {
				bloom.enabled = false;
				salle.economy();
			}
			[frames, since] = [0, 0];
		}
	});
	useTask(
		() => {
			if (!width || !height) return;
			pass.camera = salle.camera;
			composer.render();
		},
		{ stage: renderStage, autoInvalidate: false }
	);

	function click(e: MouseEvent) {
		if (commande.dragged) return;
		// With the mouse taken there is no cursor: a click acts on what the visitor is looking at.
		if (commande.locked) return onpick(salle.pick(0, 0), true);
		const box = canvas.getBoundingClientRect();
		onpick(salle.pick(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), false);
	}
	// Links are left alone: they lead out of the room.
	const anywhere = (e: MouseEvent) => !(e.target as Element).closest?.('a') && take();
	const lost = (e: Event) => {
		e.preventDefault();
		onlost();
	};
	canvas.addEventListener('click', click);
	document.addEventListener('click', anywhere);
	canvas.addEventListener('webglcontextlost', lost);
	untrack(() => onready)(salle);

	onDestroy(() => {
		canvas.removeEventListener('click', click);
		document.removeEventListener('click', anywhere);
		canvas.removeEventListener('webglcontextlost', lost);
		commande.unlock();
		commande.dispose();
		composer.dispose();
		salle.dispose();
	});
</script>
