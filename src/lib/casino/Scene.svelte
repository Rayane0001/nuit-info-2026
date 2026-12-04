<script lang="ts" module>
	import type { Hit, Lieu } from './plan.ts';
	import type { Salle } from './salle.ts';

	export type SceneProps = {
		reduced: boolean;
		/** The visitor walks the room in first or third person: the mouse is theirs to look around with. */
		libre: boolean;
		onson: (kind: 'jeton' | 'arret') => void;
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
	import { onMount } from 'svelte';
	import { Color, HalfFloatType, NoToneMapping, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
	import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
	import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
	import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
	import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
	import { createCommande } from './commande.ts';
	import { createSalle } from './salle.ts';

	const props: SceneProps = $props();
	let canvas: HTMLCanvasElement;
	let retake = () => {};
	// Walking resumes (a table is left, a card is closed, the overview is left): the mouse is taken back without a click.
	// A browser allows it when the page itself had let the mouse go, or right after a click or a key.
	$effect(() => {
		if (props.libre) retake();
	});

	onMount(() => {
		const fine = matchMedia('(pointer: fine)').matches;
		// No tone mapping: the palette must reach the screen exactly as the corridor defines it.
		const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
		renderer.toneMapping = NoToneMapping;
		let ratio = Math.min(devicePixelRatio || 1, fine ? 2 : 1.5);
		renderer.setPixelRatio(ratio);
		const scene = new Scene();
		scene.background = new Color(0x141413);
		const salle = createSalle({ reduced: props.reduced, light: !fine, onson: (kind) => props.onson(kind), onnear: (lieu) => props.onnear(lieu) });
		scene.add(salle.root);

		// A key pressed for the room while walking takes the mouse back.
		const take = () => props.libre && fine && commande.lock();
		retake = take;
		const commande = createCommande(canvas, { use: () => props.onuse(), view: () => props.onview(), leave: () => props.onleave(), lock: (locked) => props.onlock(locked), gesture: take });

		// Only what is brighter than paper white blooms: the neons, the bulbs, the jetons in flight.
		// The room is drawn into this target, not onto the canvas: edges are smoothed here, where a mouse and a large screen show them.
		const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: fine ? 4 : 0 }));
		const pass = new RenderPass(scene, salle.camera);
		const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.9, 0.6, 1);
		composer.addPass(pass);
		composer.addPass(bloom);
		composer.addPass(new OutputPass());

		let [width, height] = [0, 0];
		const resize = () => {
			[width, height] = [canvas.clientWidth, canvas.clientHeight];
			if (!width || !height) return;
			renderer.setPixelRatio(ratio);
			renderer.setSize(width, height, false);
			composer.setPixelRatio(ratio);
			composer.setSize(width, height);
			salle.resize(width, height);
		};

		// A device short of breath keeps the game and gives up, one step at a time: the mirror floor and the dust, the glow, then sharpness.
		const savings = [() => salle.economy(), () => (bloom.enabled = false), () => ((ratio = 1), resize())];
		let [frames, since, warm] = [0, 0, false];
		let last = performance.now();
		let raf = 0;
		function frame(now: number) {
			raf = requestAnimationFrame(frame);
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
			if (!width || !height) return;
			// At a table the cursor is needed again, for the lever, the pockets and the page.
			if (!props.libre) commande.unlock();
			if (aim) canvas.style.cursor = salle.hover(...aim) ? 'pointer' : '';
			aim = null;
			salle.update(dt, commande.read());
			pass.camera = salle.camera;
			composer.render();
			frames++;
			since += dt;
			if (since < 2.5) return;
			// The first window compiles shaders and uploads textures: it says nothing about the device.
			if (warm && frames / since < 42) savings.shift()?.();
			[frames, since, warm] = [0, 0, true];
		}
		raf = requestAnimationFrame(frame);

		const point = (e: MouseEvent): [number, number] => {
			const box = canvas.getBoundingClientRect();
			return [((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2];
		};
		function click(e: MouseEvent) {
			if (commande.dragged) return;
			// With the mouse taken there is no cursor: a click acts on what the visitor is looking at.
			if (commande.locked) return props.onpick(salle.pick(0, 0), true);
			// Walking with the cursor free: this click takes the mouse back and does nothing else. It never sends the pawn to whatever lay under it.
			if (props.libre && fine) return commande.lock(true);
			props.onpick(salle.pick(...point(e)), false);
		}
		// What can be clicked says so under the cursor; looked up once a frame, not once per mouse event.
		let aim: [number, number] | null = null;
		const move = (e: PointerEvent) => (aim = commande.locked || e.pointerType !== 'mouse' ? null : point(e));
		const lost = (e: Event) => {
			e.preventDefault();
			props.onlost();
		};
		canvas.addEventListener('click', click);
		canvas.addEventListener('pointermove', move);
		canvas.addEventListener('webglcontextlost', lost);
		props.onready(salle);

		return () => {
			cancelAnimationFrame(raf);
			canvas.removeEventListener('click', click);
			canvas.removeEventListener('pointermove', move);
			canvas.removeEventListener('webglcontextlost', lost);
			commande.unlock();
			commande.dispose();
			composer.dispose();
			salle.dispose();
			renderer.dispose();
		};
	});
</script>

<!-- The room is walked with the keyboard from the canvas itself; every action also exists as a button of the page. -->
<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
<canvas
	bind:this={canvas}
	tabindex="0"
	role="application"
	aria-label="Salle en 3D. Z, Q, S, D ou les flèches pour marcher, E pour jouer, V pour changer de vue, R pour les règles, Échap pour quitter une table. Tout se joue aussi avec les boutons de la page."
></canvas>

<style>
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
