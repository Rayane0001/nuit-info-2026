<script lang="ts">
	import { DEFIS, type Partie } from './partie.svelte.ts';

	let { partie }: { partie: Partie } = $props();
</script>

<p class="compteur">
	<span class="mono">Vos jetons</span>
	<span class="total">
		{#key partie.shown}<strong>{partie.shown}</strong>{/key}
		<span class="mono">/ {partie.defi.prix}</span>
		<!-- What the last coup cost, beside the pile it left. -->
		{#if partie.perte}{#key partie.perte.n}<span class="mono moins">−{partie.perte.montant}</span>{/key}{/if}
	</span>
	<span class="jauge" aria-hidden="true"><span style:--w="{Math.min(1, partie.shown / partie.defi.prix) * 100}%"></span></span>
	{#if partie.gagnes}<span class="mono rachetes">Souvenirs rachetés : {partie.gagnes} sur {DEFIS.length}</span>{/if}
	{#if partie.serie >= 2}{#key partie.serie}<span class="mono serie">Série de {partie.serie} gains</span>{/key}{/if}
</p>

<style>
	.compteur {
		display: flex;
		flex-direction: column;
		white-space: nowrap;
	}
	.total {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}
	.moins {
		color: var(--vermilion);
		animation: moins 2.4s ease-out both;
	}
	@keyframes moins {
		70% {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	.compteur strong {
		font-family: var(--mono);
		font-size: clamp(2.2rem, 7vw, 3.4rem);
		font-weight: 400;
		line-height: 1;
		color: var(--brass);
		text-shadow: 0 0 1.2rem rgb(201 168 90 / 0.55);
		display: inline-block;
		animation: tic 0.12s ease-out;
	}
	@keyframes tic {
		from {
			transform: scale(1.12);
		}
	}
	/* How far the pile is from the price, drawn: the number alone does not say « almost there ». */
	.jauge {
		display: block;
		width: min(11rem, 42vw);
		height: 4px;
		margin-top: 0.35rem;
		background: rgb(245 240 230 / 0.22);
	}
	.jauge span {
		display: block;
		width: var(--w);
		height: 100%;
		background: var(--brass);
		transition: width 0.3s;
	}
	.rachetes {
		margin-top: 0.3rem;
		color: var(--brass);
	}
	.serie {
		margin-top: 0.3rem;
		color: var(--vermilion);
		animation: tic 0.3s ease-out;
	}
</style>
