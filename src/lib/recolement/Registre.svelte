<script lang="ts">
	import { memoryById } from '#lib/collection.ts';
	import { formatShare } from '#lib/ledger.ts';
	import type { Cas } from '#lib/recoleur.ts';
	import type { Enquete } from './enquete.svelte.ts';

	/** Where the figure comes from: the calculation with its numbers, what the controls found in the real ledger, and the rows themselves. */
	let { enquete }: { enquete: Enquete } = $props();
	const SHOWN = 40;
	const dernieres = $derived(enquete.mises.slice(-SHOWN).reverse());
	const ligne = $derived(enquete.base.leading ? enquete.base.lines[enquete.base.leading] : null);
	const CONTROLES: [Cas, string, string][] = [
		['doublon', 'Aucun jeton compté deux fois', 'en double'],
		['conflit', 'Aucun jeton sur deux souvenirs', 'incohérent'],
		['manquant', 'Compteur et lignes d’accord', 'écart entre compteur et lignes']
	];
</script>

<h2 id="registre-title">Le registre : d'où vient le chiffre</h2>
{#if ligne && enquete.tete}
	<p class="calcul">
		<span class="formule"><span class="mono">{ligne.count} ÷ {enquete.base.total}</span> = <strong>{formatShare(ligne.share)}</strong></span>
		<span class="quoi">jetons pour « {enquete.tete.title} » ÷ jetons posés en tout</span>
	</p>
{:else}
	<p class="quoi">Part d'un souvenir = ses jetons ÷ les jetons posés en tout. Personne n'a encore misé.</p>
{/if}
<ul class="controles" aria-label="Contrôles du registre réel">
	{#each CONTROLES as [cas, bon, mauvais] (cas)}
		{@const n = enquete.controles[cas]}
		<li class:alerte={n > 0}><span aria-hidden="true">{n ? '✗' : '✓'}</span> {n ? `${n} ${mauvais}` : bon}</li>
	{/each}
</ul>
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="lignes" tabindex="0" role="region" aria-label="Données sources : les derniers jetons posés">
	<table>
		<caption class="mono">Les {dernieres.length} dernières lignes sur {enquete.mises.length}</caption>
		<thead>
			<tr><th scope="col">Billet</th><th scope="col">Jeton</th><th scope="col">Souvenir choisi</th><th scope="col">Posé par</th></tr>
		</thead>
		<tbody>
			{#each dernieres as m (`${m.ticket}:${m.jeton}`)}
				<tr><td class="mono">{enquete.numero(m.ticket)}</td><td class="mono">{m.jeton}</td><td>{memoryById(m.memory).title}</td><td>{m.source === 'ia' ? 'IA' : 'visiteur'}</td></tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	h2 {
		font-size: clamp(1.2rem, 3.2vw, 1.6rem);
		font-weight: 500;
	}
	.calcul {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 1rem;
	}
	/* The calculation is the one thing to read here: its numbers large, the result larger. */
	.formule {
		font-size: clamp(1.4rem, 5vw, 2rem);
		white-space: nowrap;
	}
	.formule strong {
		font-size: 1.3em;
		font-weight: 500;
		color: var(--brass);
	}
	.quoi {
		color: var(--ink-soft);
	}
	.controles {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.controles li {
		padding: 0.2rem 0.7rem;
		border: 1px solid var(--brass);
		color: var(--brass);
	}
	.controles li.alerte {
		border: 2px dashed var(--vermilion);
		color: var(--vermilion);
	}
	/* The rows take what is left of the panel, and scroll in it. */
	.lignes {
		flex: 1;
		min-height: 0;
		overflow: auto;
		border: var(--rule);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.95rem;
	}
	caption {
		padding: 0.3rem 0.6rem;
		text-align: left;
		color: var(--ink-soft);
	}
	th,
	td {
		padding: 0.3rem 0.6rem;
		text-align: left;
		border-top: 1px solid color-mix(in srgb, var(--brass) 45%, transparent);
	}
	td.mono,
	th {
		white-space: nowrap;
	}
	th {
		position: sticky;
		top: 0;
		background: var(--paper);
		font-weight: 500;
		color: var(--ink-soft);
	}
</style>
