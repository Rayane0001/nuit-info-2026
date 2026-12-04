<script lang="ts">
	import { memoryById } from '#lib/collection.ts';
	import type { Enquete } from './enquete.svelte.ts';

	/** Table 1, a datum in double: a hand of cards, one per jeton posed, and two of them are the same card. */
	let { enquete }: { enquete: Enquete } = $props();
	/** Once the pair is found only its two cards stay on the table. */
	const cartes = $derived(enquete.main.map((mise, i) => ({ mise, i, cause: enquete.enCause(i) })).filter((c) => !enquete.trouve || c.cause));
</script>

<ul class="main" class:paire={enquete.trouve}>
	{#each cartes as { mise, i, cause }, rang (i)}
		{@const figure = enquete.figures.get(mise.ticket)!}
		{@const fausse = enquete.fausses.includes(i)}
		{@const titre = memoryById(mise.memory).title}
		{#if enquete.trouve && rang === 1}<li class="signe" aria-hidden="true">=</li>{/if}
		<li style:--i={i}>
			<button
				class="piece carte"
				class:fausse
				class:cause={cause && enquete.trouve}
				disabled={enquete.trouve || fausse}
				aria-label="Carte {i + 1} : billet {figure.nom} {enquete.numero(mise.ticket)}, jeton {mise.jeton}, {titre}{fausse ? ' — fausse piste' : ''}"
				onclick={() => enquete.choisir(i)}
			>
				<span class="index" class:rouge={figure.rouge}><strong>{mise.jeton}</strong>{figure.signe}</span>
				<span class="figure" class:rouge={figure.rouge} aria-hidden="true">{figure.signe}</span>
				<span class="souvenir">{titre}</span>
				<span class="mono petit">{enquete.trouve ? (rang ? 'la copie' : 'reçue en 1er') : `billet ${enquete.numero(mise.ticket)}`}</span>
				{#if fausse}<span class="mono ruban">fausse piste</span>{/if}
				{#if enquete.decision && rang === 1}
					<span class="mono tampon" class:laiton={enquete.decision === 'acceptee'}>{enquete.decision === 'acceptee' ? 'Retirée' : 'À vérifier'}</span>
				{/if}
			</button>
		</li>
	{/each}
</ul>

<style>
	.main {
		list-style: none;
		margin: 0;
		padding: 0.5rem 0 0;
		display: grid;
		grid-template-columns: repeat(8, minmax(0, 6.6rem));
		gap: 0.5rem;
		justify-content: center;
	}
	/* Found: the two cards alone, larger, with what they are to each other between them. */
	.main.paire {
		grid-template-columns: minmax(0, 8.4rem) auto minmax(0, 8.4rem);
		align-items: center;
	}
	.paire .carte {
		font-size: 0.86rem;
	}
	.paire .figure {
		font-size: 3rem;
	}
	.carte {
		width: 100%;
		aspect-ratio: 5 / 7;
		padding: 0.35rem 0.45rem;
		display: flex;
		flex-direction: column;
		border-radius: 0.45rem;
		font-size: 0.72rem;
		text-align: left;
	}
	/* The corner of a playing card: the jeton's number over the ticket's figure. */
	.index {
		display: flex;
		flex-direction: column;
		align-items: center;
		align-self: flex-start;
		font-size: 1rem;
		line-height: 1;
	}
	.index strong {
		font-size: 1.5rem;
		font-weight: 500;
	}
	.figure {
		flex: 1;
		display: grid;
		place-items: center;
		font-size: 2.3rem;
		line-height: 1;
	}
	.souvenir {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	@media (max-width: 62rem) {
		.main {
			grid-template-columns: repeat(4, minmax(0, 5.6rem));
			gap: 0.4rem;
		}
	}
	@media (max-width: 30rem) {
		.main.paire {
			grid-template-columns: minmax(0, 5.4rem) auto minmax(0, 5.4rem);
			padding-top: 0.2rem;
		}
		.paire .carte {
			font-size: 0.62rem;
		}
		.paire .figure {
			font-size: 1.7rem;
		}
		.carte {
			padding: 0.25rem 0.3rem;
			font-size: 0.6rem;
		}
		.index strong {
			font-size: 1.15rem;
		}
		.figure {
			font-size: 1.6rem;
		}
	}
</style>
