<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Trailer from '#lib/components/Trailer.svelte';
	import World from '#lib/world/World.svelte';

	const TRAILER_KEY = 'bande-annonce';
	let showTrailer = $state(false);
	// The trailer is filmed in the real hall as soon as its 3D is drawn: which line is on screen, and whether the set is ready.
	let beat = $state(0);
	let live = $state(false);

	function endTrailer() {
		sessionStorage.setItem(TRAILER_KEY, '1');
		// The trailer dissolves into the museum rather than cutting to it; focus only once the world is no longer inert.
		const close = async () => {
			showTrailer = false;
			await tick();
			document.getElementById('commencer')?.focus();
		};
		if (document.startViewTransition) document.startViewTransition(close);
		else close();
	}

	// Every new visit opens on the trailer; a reload or a return from a side room in the same tab does not replay it.
	onMount(() => (showTrailer = sessionStorage.getItem(TRAILER_KEY) !== '1'));
</script>

{#if showTrailer}<Trailer onend={endTrailer} onbeat={(b) => (beat = b)} {live} />{/if}
<World behind={showTrailer} {beat} onready={() => (live = true)} onreplay={() => (showTrailer = true)} />
