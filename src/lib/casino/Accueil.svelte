<script lang="ts">
	import type { Memory } from '#lib/collection.ts';
	import { DEFIS, START } from './partie.svelte.ts';

	type Props = { but: Memory; webgl: 'attente' | 'ok' | 'absent'; tactile: boolean; keys: string; onenter: () => void; onskip: () => void };
	let { but, webgl, tactile, keys, onenter, onskip }: Props = $props();
</script>

<p class="mono kicker">Salle des hasards heureux</p>
<h1 id="accueil-title">Rachetez un souvenir</h1>
<p class="but"><span class="mono">{but.inv} · {but.year}</span> {but.title}</p>
<ol class="etapes">
	<li>Vous avez <strong>{START} jetons</strong>. Faites-en <strong>{DEFIS[0].prix}</strong> aux quatre tables.</li>
	<li>Battez <strong>le Gardien</strong> au blackjack : le souvenir est à vous.</li>
	<li>Il en garde {DEFIS.length} : les suivants valent {DEFIS.slice(1).map((d) => d.prix).join(' puis ')} jetons.</li>
</ol>
{#if webgl === 'ok'}
	<ul class="touches mono">
		{#if tactile}
			<li><kbd>Manette</kbd> marcher</li>
			<li><kbd>Glisser</kbd> regarder</li>
			<li><kbd>Toucher une table</kbd> jouer</li>
		{:else}
			<li><kbd>{keys}</kbd> marcher</li>
			<li><kbd>Souris</kbd> regarder</li>
			<li><kbd>E</kbd> jouer</li>
			<li><kbd>R</kbd> règles</li>
		{/if}
	</ul>
{:else if webgl === 'absent'}
	<p class="note">Votre appareil n'affiche pas la salle en 3D : toutes les tables se jouent quand même.</p>
{:else}
	<p class="mono note">On allume les néons…</p>
{/if}
<div class="actions">
	{#if webgl === 'ok'}<button class="label-btn accent" onclick={onenter}>Entrer dans la salle</button>{/if}
	<button class="label-btn" class:accent={webgl !== 'ok'} onclick={onskip}>Jouer sans marcher</button>
</div>
<p class="mono note">Aucun argent : les jetons ne s'achètent pas et ne quittent pas cette salle.</p>
<p class="mono note">Les jeux détournés du musée : <a href="/hasards/dates">la roulette des dates</a> · <a href="/hasards">le bluff</a></p>

<style>
	.kicker {
		color: var(--ink-soft);
	}
	/* The memory at stake reads like its label in the museum. */
	.but {
		border-left: 3px solid var(--vermilion);
		padding-left: 0.9rem;
		font-size: 1.2rem;
	}
	.but span {
		display: block;
		font-size: 0.8rem;
		color: var(--ink-soft);
	}
	.etapes {
		margin: 0;
		padding-left: 1.2rem;
		display: grid;
		gap: 0.3rem;
	}
	strong {
		font-weight: 400;
		color: var(--brass);
	}
	.touches {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		color: var(--ink-soft);
	}
	a {
		color: var(--ink);
	}
</style>
