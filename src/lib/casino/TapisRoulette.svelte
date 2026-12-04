<script lang="ts">
	import { CHANCES, NOMS, couleur, rend, type Mises, type Pari } from './roue.ts';

	type Props = {
		mises: Mises;
		/** The number the ball stopped on, until the next coup. */
		sorti: number | null;
		fige: boolean;
		onpose: (pari: Pari) => void;
	};
	let { mises, sorti, fige, onpose }: Props = $props();
	/** The mat of a real table: 0 on its own, then twelve columns of three, 3 on top and 1 at the bottom. */
	const NUMEROS = [3, 2, 1].flatMap((top) => Array.from({ length: 12 }, (_, column) => column * 3 + top));
</script>

{#snippet jeton(pari: Pari)}
	{#if mises[pari]}<span class="pose">{mises[pari]}</span>{/if}
{/snippet}

<div class="tapis" role="group" aria-label="Tapis de la roulette : cliquez une case pour y poser un jeton">
	<div class="numeros">
		{#each [0, ...NUMEROS] as n (n)}
			{@const pari = `n${n}` as const}
			<button class="case {couleur(n)}" class:misee={mises[pari]} class:sorti={sorti === n} disabled={fige} onclick={() => onpose(pari)} aria-label="{n} {couleur(n)}, paie 36 fois{mises[pari] ? `, ${mises[pari]} misés` : ''}{sorti === n ? ', numéro sorti' : ''}">
				{n}{@render jeton(pari)}
			</button>
		{/each}
	</div>
	<div class="chances">
		{#each CHANCES as c, i (c)}
			<button class="case chance {c}" class:sorti={sorti !== null && rend(c, sorti) > 0} disabled={fige} onclick={() => onpose(c)} aria-label="{NOMS[c]}, paie 2 fois, touche {i + 1}{mises[c] ? `, ${mises[c]} misés` : ''}">
				<kbd>{i + 1}</kbd>
				{#if c === 'rouge' || c === 'noir'}<span class="puce"></span>{/if}
				{NOMS[c]}<span class="mono fois">×2</span>{@render jeton(c)}
			</button>
		{/each}
	</div>
</div>

<style>
	.tapis {
		align-self: center;
		max-width: 100%;
		padding: 0.35rem;
		background: #0f3d24;
		border: 2px solid var(--brass);
		display: grid;
		gap: 0.3rem;
	}
	.numeros {
		display: grid;
		/* Every case is a 44 px target, for a finger as for a mouse. */
		grid-template: repeat(3, 2.75rem) / 2.8rem repeat(12, 2.75rem);
		grid-auto-flow: row;
		gap: 2px;
		/* On a phone the twelve columns slide under the finger; the six even chances stay in sight below. */
		overflow-x: auto;
		overscroll-behavior-x: contain;
	}
	.case {
		position: relative;
		appearance: none;
		padding: 0;
		border: 1px solid rgb(245 240 230 / 0.55);
		color: #f5f0e6;
		font-family: var(--mono);
		font-size: 0.9rem;
		cursor: pointer;
	}
	.vert {
		grid-row: 1 / 4;
		background: #1f7a45;
	}
	.rouge {
		background: #b52a23;
	}
	.noir {
		background: #1b1a18;
	}
	.case:hover:not(:disabled),
	.case:focus-visible {
		outline: 2px solid #f5f0e6;
		outline-offset: -3px;
	}
	.case:disabled {
		cursor: default;
	}
	/* The number the ball chose: ringed in brass, and its winning chances with it. */
	.sorti {
		box-shadow: inset 0 0 0 3px var(--brass);
		z-index: 1;
	}
	.sorti:not(.chance) {
		animation: sorti 0.9s ease-in-out 3;
	}
	@keyframes sorti {
		50% {
			box-shadow: inset 0 0 0 3px var(--brass), 0 0 1.1rem 0.3rem rgb(201 168 90 / 0.8);
		}
	}
	.chances {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 2px;
	}
	.chance {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 2.75rem;
		background: #14522f;
		font-size: 0.78rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.chance kbd {
		opacity: 0.7;
	}
	.fois {
		opacity: 0.7;
	}
	.puce {
		width: 0.7em;
		height: 0.7em;
		border: 1px solid #f5f0e6;
		background: #1b1a18;
	}
	.chance.rouge .puce {
		background: #d63a30;
	}
	.chance:is(.rouge, .noir) {
		background: #14522f;
	}
	/* A jeton lying on its case, with what it stakes. */
	.pose {
		position: absolute;
		top: 50%;
		left: 50%;
		translate: -50% -50%;
		display: grid;
		place-items: center;
		min-width: 1.7rem;
		height: 1.7rem;
		padding: 0 0.2rem;
		border-radius: 1rem;
		background: var(--brass);
		border: 2px dashed #141413;
		color: #141413;
		font-size: 0.78rem;
		letter-spacing: 0;
		box-shadow: 0 2px 0 rgb(0 0 0 / 0.6);
		pointer-events: none;
	}
	/* On a number the jeton lies beside it, smaller: the number stays readable. */
	.misee {
		padding-left: 0.3rem;
		text-align: left;
	}
	.numeros .pose {
		left: auto;
		right: 0.1rem;
		translate: 0 -50%;
		min-width: 1.3rem;
		height: 1.3rem;
		border-width: 1px;
		font-size: 0.62rem;
	}
	/* On a named chance the jeton sits on the corner, so the name stays readable under it. */
	.chance .pose {
		top: -0.45rem;
		left: auto;
		right: -0.2rem;
		translate: none;
		z-index: 2;
	}
	@media (max-width: 44rem) {
		/* The six chances keep to one row, so the wheel stays in sight above the mat. */
		.chance {
			gap: 0.2rem;
			font-size: 0.64rem;
			letter-spacing: 0;
		}
		.chance :is(kbd, .fois) {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sorti:not(.chance) {
			animation: none;
		}
	}
</style>
