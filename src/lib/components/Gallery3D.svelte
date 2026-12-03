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
	let gallery = $state<ReturnType<typeof import('#lib/gallery3d.ts').createGallery> | null>(null);
	let showSwipeHint = $state(false);
	let hintShown = false;
	let hintTimer: ReturnType<typeof setTimeout> | null = null;
	let hintHideTimer: ReturnType<typeof setTimeout> | null = null;

	const dismissHint = () => {
		showSwipeHint = false;
		if (hintTimer) clearTimeout(hintTimer);
		if (hintHideTimer) clearTimeout(hintHideTimer);
	};

	$effect(() => {
		gallery?.update(galleryState);
	});

	/** Plays the walk across the line; resolves at once when there is no stage to play it on. */
	export const walk = async () => {
		if (!gallery || !canvas) return;
		// On phones the button sits below the stage: bring the stage back so the walk is seen, not played under the HUD.
		canvas.scrollIntoView({ block: 'center', behavior: 'smooth' });
		gallery.setPaused(false);
		await gallery.walk();
	};

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.createElement('canvas').getContext('webgl2')) {
			active = false;
			return;
		}
		active = true;
		const coarse = matchMedia('(pointer: coarse)').matches;
		let disposed = false;
		let io: IntersectionObserver | null = null;
		let inView = false;
		const syncPause = () => {
			gallery?.setPaused(!inView || document.hidden);
			if (inView && coarse && !hintShown) {
				hintShown = true;
				hintTimer = setTimeout(() => {
					showSwipeHint = true;
					hintHideTimer = setTimeout(() => (showSwipeHint = false), 3000);
				}, 1300);
			}
		};

		(async () => {
			const [{ createGallery }] = await Promise.all([import('#lib/gallery3d.ts'), tick()]);
			if (disposed || !canvas || !canvas.getContext('webgl2', { antialias: true })) {
				active = false;
				return;
			}
			gallery = createGallery(canvas, { onGap: (gap) => ongap(gap) });
			if (typeof IntersectionObserver !== 'undefined') {
				io = new IntersectionObserver(
					// Under load entries batch up: only the newest says where the stage is now.
					(entries) => {
						inView = entries.at(-1)!.isIntersecting;
						syncPause();
					},
					{ threshold: 0.2 }
				);
				io.observe(canvas);
			} else {
				inView = true;
			}
			document.addEventListener('visibilitychange', syncPause);
			syncPause();
		})();

		return () => {
			disposed = true;
			dismissHint();
			io?.disconnect();
			document.removeEventListener('visibilitychange', syncPause);
			gallery?.dispose();
			gallery = null;
		};
	});
</script>

{#if active}
	<div class="stage">
		<canvas bind:this={canvas} aria-hidden="true" onpointerdown={dismissHint}></canvas>
		{#if showSwipeHint}
			<p class="swipe-hint mono" aria-hidden="true">← Glissez pour parcourir la frise →</p>
		{/if}
	</div>
{/if}

<style>
	.stage {
		position: relative;
		grid-area: 1 / 1;
		margin-inline: calc(-1 * clamp(1rem, 4vw, 3rem));
		height: min(68svh, 640px);
		background: #0c0a08;
		border-block: var(--rule);
		overflow: hidden;
	}
	@media (max-width: 600px) {
		.stage {
			height: 56svh;
			min-height: 320px;
		}
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: pan-y;
	}
	.swipe-hint {
		position: absolute;
		top: 0.65rem;
		left: 50%;
		transform: translateX(-50%);
		background: rgba(18, 16, 13, 0.9);
		color: var(--paper);
		border: 1px solid var(--brass);
		padding: 0.32rem 0.65rem;
		font-size: 0.66rem;
		white-space: nowrap;
		pointer-events: none;
	}
</style>
