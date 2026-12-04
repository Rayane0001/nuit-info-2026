<script lang="ts">
	import { PRIX, type Partie } from './partie.svelte.ts';

	let { partie }: { partie: Partie } = $props();
</script>

<p class="compteur">
	<span class="mono">Vos jetons</span>
	<span class="total">
		{#key partie.shown}<strong>{partie.shown}</strong>{/key}
		<span class="mono">/ {PRIX}</span>
	</span>
	<span class="jauge" aria-hidden="true"><span style:--w="{Math.min(1, partie.shown / PRIX) * 100}%"></span></span>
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
	.serie {
		margin-top: 0.3rem;
		color: var(--vermilion);
		animation: tic 0.3s ease-out;
	}
</style>
