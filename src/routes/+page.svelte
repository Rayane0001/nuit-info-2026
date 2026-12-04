<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { IDLE_MS } from '#lib/clock.ts';
	import { Visit } from '#lib/visit.svelte.ts';
	import Entrance from '#lib/components/Entrance.svelte';
	import Permanent from '#lib/components/Permanent.svelte';
	import Memories from '#lib/components/Memories.svelte';
	import Ending from '#lib/components/Ending.svelte';
	import Trailer from '#lib/components/Trailer.svelte';

	const visit = new Visit();
	const POLL_MS = 5000;
	const TRAILER_KEY = 'bande-annonce';
	const VISIT_KEY = 'visite';
	/** Before the line the erosion only eats the far end of the drawing, never a memory. */
	const AMBIENT_MAX = 3;
	let erased = $state(0);
	let showTrailer = $state(false);
	let lastInput = Date.now();
	let reduced = false;

	function endTrailer() {
		localStorage.setItem(TRAILER_KEY, '1');
		// The trailer dissolves into the museum rather than cutting to it.
		// Focus only once the overlay is gone: until then <main> is inert and refuses it.
		const close = async () => {
			showTrailer = false;
			await tick();
			document.getElementById('commencer')?.focus();
		};
		if (document.startViewTransition) document.startViewTransition(close);
		else close();
		lastInput = Date.now();
	}

	function go(id: string) {
		const el = document.getElementById(id);
		el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
		el?.focus({ preventScroll: true });
	}

	function begin() {
		if (visit.phase !== 'entree') return;
		visit.start();
		go('exposition');
	}

	/** The visite guidée: one stop further down the corridor per idle period. */
	function guide() {
		const stop = ['exposition', 'ligne', 'souvenirs'].map((id) => document.getElementById(id)).find((el) => el && el.getBoundingClientRect().top > 80);
		if (visit.phase === 'entree') begin();
		else if (stop) go(stop.id);
	}

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		showTrailer = localStorage.getItem(TRAILER_KEY) !== '1';
		visit.resume(sessionStorage.getItem(VISIT_KEY));
		// Input only delays the guide: the visit starts from the button, a scroll, or the guide itself.
		const onInput = () => (lastInput = Date.now());
		const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'] as const;
		for (const ev of events) addEventListener(ev, onInput, { passive: true });

		// A scroll check, not an IntersectionObserver: a fast fling or a jump can carry the line past the viewport unseen.
		const line = document.getElementById('ligne')!;
		const onScroll = () => {
			if (visit.phase === 'entree' && scrollY > innerHeight / 2) visit.start();
			// The line opens only once the inventory is done: its result decides which futures are left to save.
			if (visit.inventoryDone && line.getBoundingClientRect().top < innerHeight * 0.65) visit.crossLine();
		};
		addEventListener('scroll', onScroll, { passive: true });
		onScroll();

		let beats = 0;
		const ambient = setTimeout(() => (erased = 1), 2000);
		const heartbeat = setInterval(() => {
			if (showTrailer || visit.frozen || visit.phase === 'fin') return;
			beats++;
			if (visit.phase !== 'souvenirs' && beats % 8 === 0 && erased && erased < AMBIENT_MAX) erased++;
			// While cards are out, their own ink is the clock; after the line a judge gets time to read before the house closes the bets.
			if (visit.phase === 'expo' && !visit.inventoryDone) return;
			if (Date.now() - lastInput < (visit.phase === 'souvenirs' ? 2 * IDLE_MS : IDLE_MS)) return;
			lastInput = Date.now();
			if (visit.phase === 'souvenirs') visit.rienNeVaPlus();
			else guide();
		}, 1000);

		return () => {
			for (const ev of events) removeEventListener(ev, onInput);
			removeEventListener('scroll', onScroll);
			clearTimeout(ambient);
			clearInterval(heartbeat);
		};
	});

	// The ending: show it, then keep the registry live (AI visitors' mises land here too).
	$effect(() => {
		if (visit.phase !== 'fin') return;
		// Kept for this tab only: the side rooms lead back to the ticket.
		sessionStorage.setItem(VISIT_KEY, visit.snapshot());
		tick().then(() => go('fin'));
		const poll = setInterval(() => visit.refresh(), POLL_MS);
		return () => clearInterval(poll);
	});
</script>

{#if showTrailer}<Trailer onend={endTrailer} />{/if}

<main inert={showTrailer}>
	<Entrance remaining={visit.alive.length} {erased} behind={showTrailer} onstart={begin} onreplay={() => (showTrailer = true)} />
	<Permanent {visit} />
	<Memories {visit} />
	{#if visit.phase === 'fin'}<Ending {visit} onrestart={() => (sessionStorage.removeItem(VISIT_KEY), visit.restart(), tick().then(() => go('exposition')))} />{/if}
</main>
