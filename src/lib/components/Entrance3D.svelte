<script lang="ts">
	import { onMount, tick } from 'svelte';

	let { lit, paused = false, active = $bindable(false) }: { lit: number; paused?: boolean; active?: boolean } = $props();
	let canvas = $state<HTMLCanvasElement | null>(null);
	let inView = $state(true), hidden = $state(false);
	let stage = $state<ReturnType<typeof import('#lib/entrance3d.ts').createEntrance> | null>(null);

	$effect(() => stage?.update(lit));
	// Behind the trailer the stage would only steal frames from it.
	$effect(() => stage?.setPaused(paused || !inView || hidden));

	onMount(() => {
		// Reduced motion or no WebGL2: the ink drawing it replaces stays.
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.createElement('canvas').getContext('webgl2')) return;
		active = true;
		let disposed = false, io: IntersectionObserver | null = null;
		const sync = () => (hidden = document.hidden);
		(async () => {
			const [{ createEntrance }] = await Promise.all([import('#lib/entrance3d.ts'), tick()]);
			if (disposed || !canvas) return;
			stage = createEntrance(canvas);
			io = new IntersectionObserver((entries) => (inView = entries.at(-1)!.isIntersecting));
			io.observe(canvas);
			document.addEventListener('visibilitychange', sync);
		})();
		return () => {
			disposed = true;
			io?.disconnect();
			document.removeEventListener('visibilitychange', sync);
			stage?.dispose();
			stage = null;
		};
	});
</script>

{#if active}<canvas bind:this={canvas} aria-hidden="true"></canvas>{/if}

<style>
	canvas {
		display: block;
		width: 100%;
		height: min(70svh, 560px);
		border: var(--rule);
		background: #0c0a08;
	}
	@media (max-width: 760px) {
		canvas {
			height: 28svh;
		}
	}
</style>
