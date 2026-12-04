<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { Plaque } from '#lib/plaques3d.ts';

	let { plaques, active = $bindable(false) }: { plaques: Plaque[]; active?: boolean } = $props();
	let canvas = $state<HTMLCanvasElement | null>(null);

	onMount(() => {
		// Reduced motion or no WebGL2: the DOM plaques below already say everything.
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.createElement('canvas').getContext('webgl2')) return;
		active = true;
		let wall: { setPaused(p: boolean): void; dispose(): void } | null = null;
		let io: IntersectionObserver | null = null;
		let inView = false, disposed = false;
		const sync = () => wall?.setPaused(!inView || document.hidden);
		(async () => {
			const [{ createPlaques }] = await Promise.all([import('#lib/plaques3d.ts'), tick()]);
			if (disposed || !canvas) return;
			wall = createPlaques(canvas, plaques);
			io = new IntersectionObserver(([e]) => ((inView = e.isIntersecting), sync()), { threshold: 0 });
			io.observe(canvas);
			document.addEventListener('visibilitychange', sync);
		})();
		return () => {
			disposed = true;
			io?.disconnect();
			document.removeEventListener('visibilitychange', sync);
			wall?.dispose();
		};
	});
</script>

{#if active}<canvas bind:this={canvas} aria-hidden="true"></canvas>{/if}

<style>
	canvas {
		display: block;
		width: calc(100% + 2 * clamp(1rem, 4vw, 3rem));
		margin: 1.5rem calc(-1 * clamp(1rem, 4vw, 3rem));
		height: 50svh;
		min-height: 300px;
		background: #0c0a08;
		border-block: var(--rule);
		touch-action: pan-y;
	}
	@media (max-width: 600px) {
		canvas {
			height: 45svh;
		}
	}
</style>
