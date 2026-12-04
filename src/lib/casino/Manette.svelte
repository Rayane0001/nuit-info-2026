<script lang="ts">
	/** The thumb stick of touch screens. Keys, and the page's own buttons, do the same without it. */
	let { onsteer }: { onsteer: (strafe: number, forward: number) => void } = $props();
	const REACH = 44;
	let base: HTMLElement;
	let knob = $state({ x: 0, y: 0 });

	function move(e: PointerEvent) {
		const box = base.getBoundingClientRect();
		let x = e.clientX - (box.left + box.width / 2);
		let y = e.clientY - (box.top + box.height / 2);
		const far = Math.hypot(x, y);
		if (far > REACH) [x, y] = [(x * REACH) / far, (y * REACH) / far];
		knob = { x, y };
		onsteer(x / REACH, -y / REACH);
	}

	function end() {
		knob = { x: 0, y: 0 };
		onsteer(0, 0);
	}
</script>

<div
	class="manette"
	bind:this={base}
	aria-hidden="true"
	onpointerdown={(e) => {
		base.setPointerCapture(e.pointerId);
		move(e);
	}}
	onpointermove={(e) => e.buttons && move(e)}
	onpointerup={end}
	onpointercancel={end}
>
	<span style:transform="translate({knob.x}px, {knob.y}px)"></span>
</div>

<style>
	.manette {
		flex: none;
		width: 7.5rem;
		height: 7.5rem;
		border-radius: 50%;
		border: 1px solid var(--ink);
		background: rgb(20 20 19 / 0.55);
		display: grid;
		place-items: center;
		touch-action: none;
		pointer-events: auto;
	}
	span {
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: var(--vermilion);
	}
</style>
