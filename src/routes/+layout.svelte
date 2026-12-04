<script lang="ts">
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { STAMPS, passport } from '#lib/passport.svelte.ts';

	let { children } = $props();

	onMount(() => passport.load(localStorage));
	// Rooms turn like the pages of a catalogue (View Transitions API; browsers without it just cut).
	onNavigate((nav) => {
		if (!document.startViewTransition || nav.from?.url.pathname === nav.to?.url.pathname) return;
		return new Promise((resolve) => {
			const turn = document.startViewTransition(async () => (resolve(), await nav.complete));
			// A browser may give the animation up (the viewport changed size mid-way): the room is reached all the same, it just cuts.
			turn.ready.catch(() => {});
		});
	});
	$effect(() => {
		if (!passport.fresh) return;
		const t = setTimeout(() => (passport.fresh = null), 4000);
		return () => clearTimeout(t);
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Inventaire avant oubli — Musée des réussites de l'Humanité</title>
</svelte:head>

{@render children()}

<div class="stamp-toast" role="status" aria-live="polite">
	{#if passport.fresh}
		<p><span class="mono">Tampon obtenu · {passport.stamps.length} / {Object.keys(STAMPS).length}</span> {STAMPS[passport.fresh]}{passport.complete ? ' — passeport complet !' : ''}</p>
	{/if}
</div>

<style>
	.stamp-toast {
		position: fixed;
		top: 1rem;
		right: 1rem;
		z-index: 50;
		pointer-events: none;
	}
	.stamp-toast p {
		background: var(--paper);
		border: 3px double var(--vermilion);
		color: var(--vermilion);
		padding: 0.6rem 0.9rem;
		transform: rotate(-3deg);
		animation: stamp 0.35s cubic-bezier(0.2, 1.6, 0.4, 1);
		max-width: 18rem;
	}
	.stamp-toast span {
		display: block;
		font-size: 0.75rem;
	}
	@keyframes stamp {
		from { transform: rotate(-12deg) scale(1.8); opacity: 0; }
	}
</style>
