<script lang="ts">
	/** One-point perspective corridor in ink. `erased` segments vanish from the far end (2046) towards the viewer. */
	let { erased = 0 }: { erased?: number } = $props();

	const W = 600, H = 400, VX = 300, VY = 170;
	const depths = [0, 0.3, 0.52, 0.68, 0.8, 0.88];
	const ring = (t: number) => ({ x0: VX * t, y0: VY * t, x1: W + (VX - W) * t, y1: H + (VY - H) * t });
	const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

	// Segments far → near, so index 0 is the first to un-draw.
	const segments = depths
		.slice(0, -1)
		.map((t, i) => {
			const n = ring(t), f = ring(depths[i + 1]);
			const mid = (k: number) => ({ x0: lerp(n.x0, f.x0, k), x1: lerp(n.x1, f.x1, k), y0: lerp(n.y0, f.y0, k), y1: lerp(n.y1, f.y1, k) });
			const a = mid(0.25), b = mid(0.7);
			const frameL = `M${a.x0},${lerp(a.y0, a.y1, 0.3)} L${b.x0},${lerp(b.y0, b.y1, 0.33)} L${b.x0},${lerp(b.y0, b.y1, 0.6)} L${a.x0},${lerp(a.y0, a.y1, 0.62)} Z`;
			const frameR = `M${a.x1},${lerp(a.y0, a.y1, 0.3)} L${b.x1},${lerp(b.y0, b.y1, 0.33)} L${b.x1},${lerp(b.y0, b.y1, 0.6)} L${a.x1},${lerp(a.y0, a.y1, 0.62)} Z`;
			const plaque = `M${lerp(a.x0, a.x1, 0.42)},${a.y1} L${lerp(a.x0, a.x1, 0.58)},${a.y1} L${lerp(b.x0, b.x1, 0.56)},${b.y1} L${lerp(b.x0, b.x1, 0.44)},${b.y1} Z`;
			const edges = `M${n.x0},${n.y0} L${f.x0},${f.y0} M${n.x1},${n.y0} L${f.x1},${f.y0} M${n.x0},${n.y1} L${f.x0},${f.y1} M${n.x1},${n.y1} L${f.x1},${f.y1}`;
			const door = `M${f.x0},${f.y0} H${f.x1} V${f.y1} H${f.x0} Z`;
			return [edges, door, frameL, frameR, plaque];
		})
		.reverse();
	const back = ring(depths.at(-1)!);
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label="Un couloir de musée dessiné à l'encre, vu en perspective. Au fond, l'année 2046 s'efface.">
	<g class="seg" class:gone={erased > 0}>
		<text x={VX} y={(back.y0 + back.y1) / 2 + 5} text-anchor="middle">2046</text>
	</g>
	{#each segments as paths, i (i)}
		<g class="seg" class:gone={i < erased}>
			{#each paths as d (d)}<path {d} pathLength="1" />{/each}
		</g>
	{/each}
</svg>

<style>
	svg {
		width: 100%;
		height: auto;
		display: block;
	}
	path {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.2;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 0;
		transition: stroke-dashoffset 3.5s cubic-bezier(0.6, 0, 0.4, 1);
	}
	text {
		font-family: var(--mono);
		font-size: 13px;
		letter-spacing: 0.15em;
		fill: var(--vermilion);
		transition: opacity 3s;
	}
	.gone path {
		stroke-dashoffset: -1;
	}
	.gone text {
		opacity: 0;
	}
</style>
