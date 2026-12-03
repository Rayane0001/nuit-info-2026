<script lang="ts">
	import { line, plaquesSource } from '#lib/collection.ts';
	import type { Visit } from '#lib/visit.svelte.ts';
	import Inventory from './Inventory.svelte';

	let { visit }: { visit: Visit } = $props();
</script>

<section class="expo" id="exposition" tabindex="-1" aria-labelledby="expo-title">
	<header class="room">
		<p class="mono">Exposition permanente · réel et sourcé</p>
		<h2 id="expo-title">2006 — 2026</h2>
	</header>

	<Inventory {visit} />

	<p class="mono credit"><a href={plaquesSource} target="_blank" rel="noopener">Sujets et chiffres : nuitdelinfo.com ↗</a></p>
</section>

<section class="line" id="ligne" tabindex="-1" aria-label="La ligne du présent">
	<p class="here">Vous êtes ici — jeudi 3 décembre 2026, 16 h 39</p>
	<p class="paris"><span class="mono">{line.title}</span> {line.text}</p>
</section>

<style>
	.expo {
		padding: 3rem clamp(1rem, 4vw, 3rem);
	}
	.room {
		border-top: var(--rule);
		padding-top: 0.5rem;
		margin-bottom: 2rem;
	}
	.room h2 {
		font-size: clamp(2rem, 5vw, 3.4rem);
		font-weight: 400;
	}
	.credit {
		margin-top: 1.5rem;
		color: var(--ink-soft);
		font-size: 0.68rem;
	}
	.line {
		margin: 2rem 0 0;
		padding: 1.2rem clamp(1rem, 4vw, 3rem);
		border-block: 3px solid var(--vermilion);
		text-align: center;
	}
	.here {
		font-size: clamp(1.25rem, 3vw, 1.8rem);
	}
	.paris {
		margin-top: 0.3rem;
		font-style: italic;
		color: var(--ink-soft);
	}
</style>
