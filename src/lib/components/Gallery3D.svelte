<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { GalleryState } from '#lib/gallery3d.ts';

	let {
		state: galleryState,
		ongap,
		active = $bindable(false)
	}: {
		state: GalleryState;
		ongap: (gap: number) => void;
		active?: boolean;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let gallery = $state<{ update(s: GalleryState): void; setPaused(p: boolean): void; dispose(): void } | null>(null);

	$effect(() => {
		gallery?.update(galleryState);
	});

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.createElement('canvas').getContext('webgl2')) {
			active = false;
			return;
		}
		active = true;
		let disposed = false;
		let io: IntersectionObserver | null = null;
		let inView = true;
		const syncPause = () => gallery?.setPaused(!inView || document.hidden);

		(async () => {
			const [{ createGallery }] = await Promise.all([import('#lib/gallery3d.ts'), tick()]);
			if (disposed || !canvas || !canvas.getContext('webgl2', { antialias: true })) {
				active = false;
				return;
			}
			gallery = createGallery(canvas, { onGap: (gap) => ongap(gap) });
			if (typeof IntersectionObserver !== 'undefined') {
				io = new IntersectionObserver(([e]) => {
					inView = e.isIntersecting;
					syncPause();
				});
				io.observe(canvas);
			}
			document.addEventListener('visibilitychange', syncPause);
			syncPause();
		})();

		return () => {
			disposed = true;
			io?.disconnect();
			document.removeEventListener('visibilitychange', syncPause);
			gallery?.dispose();
			gallery = null;
		};
	});
</script>

{#if active}
	<div class="stage">
		<canvas bind:this={canvas} aria-hidden="true"></canvas>
	</div>
{/if}

<style>
	.stage {
		grid-area: 1 / 1;
		margin-inline: calc(-1 * clamp(1rem, 4vw, 3rem));
		height: min(72vh, 680px);
		background: #090908;
		border-block: var(--rule);
		overflow: hidden;
	}
	@media (max-width: 520px) {
		.stage {
			height: 60vh;
			min-height: 320px;
		}
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: pan-y;
	}
</style>
