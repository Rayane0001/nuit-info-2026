<script lang="ts">
	import { DIZAINES, LAST, NOW, POCKETS, QUINTES, ZERO, colourOf, label, pays, type Bets } from '#lib/roulette.ts';

	type Props = { bets: Bets; open: boolean; ball: number | null; hit: number | null; ai: string | null; onput: (zone: string) => void; ontake: (zone: string) => void };
	let { bets, open, ball, hit, ai, onput, ontake }: Props = $props();

	/** Roving tabindex: the 41 years are one tab stop, walked with the arrows. */
	let cursor = $state(NOW);

	/** Grid row of a year: the zero on row 1, four rows of written years, the 2026 line, four rows to write. */
	const row = (year: number) => {
		const r = Math.floor((year - ZERO - 1) / 5);
		return r < 4 ? r + 2 : r + 3;
	};
	const jetons = (zone: string) => (bets[zone] ? `, ${bets[zone]} jeton${bets[zone] > 1 ? 's' : ''} dessus` : '');
	const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 };

	function keys(e: KeyboardEvent, zone: string, year?: number) {
		if (e.key === 'Backspace' || e.key === 'Delete') {
			e.preventDefault();
			return ontake(zone);
		}
		const step = STEPS[e.key];
		if (year === undefined || !step) return;
		e.preventDefault();
		cursor = year === ZERO && step > 0 ? ZERO + 1 : Math.min(LAST, Math.max(ZERO, year + step));
		document.getElementById(`case-${cursor}`)?.focus();
	}
</script>

{#snippet marks(zone: string)}
	{#if bets[zone]}<span class="jeton" aria-hidden="true">{bets[zone]}</span>{/if}
	{#if ai === zone}<span class="tag">IA</span>{/if}
{/snippet}

{#snippet side(zone: string, short: string, r: number | string, c: number | string)}
	<button
		class="zone"
		style:grid-row={r}
		style:grid-column={c}
		disabled={!open}
		aria-label="{short}, {label(zone)}, ×{pays(zone)}{jetons(zone)}"
		onclick={() => onput(zone)}
		onkeydown={(e) => keys(e, zone)}
	>
		<span>{short}</span><span>×{pays(zone)}</span>{@render marks(zone)}
	</button>
{/snippet}

<div class="tapis" class:done={hit !== null} role="group" aria-label="Tapis de la roulette, {ZERO} à {LAST}">
	<p class="sr-only">Sur les années : flèches pour se déplacer, Entrée pour poser un jeton, Retour arrière pour le reprendre.</p>
	{#each POCKETS as y (y)}
		{@const zone = `plein:${y}`}
		{@const colour = colourOf(y)}
		<button
			id="case-{y}"
			class="case {colour ?? 'zero'}"
			class:ball={ball === y}
			class:hit={hit === y}
			style:grid-row={y === ZERO ? 1 : row(y)}
			style:grid-column={y === ZERO ? '2 / 7' : ((y - ZERO - 1) % 5) + 2}
			tabindex={cursor === y ? 0 : -1}
			disabled={!open}
			aria-label="{y}, {colour === 'passe' ? 'déjà écrite' : colour === 'futur' ? 'à écrire' : 'le zéro'}, ×{pays(zone)}{jetons(zone)}"
			onclick={() => onput(zone)}
			onfocus={() => (cursor = y)}
			onkeydown={(e) => keys(e, zone, y)}
		>
			{y}{@render marks(zone)}
		</button>
	{/each}
	<p class="ici mono">Vous êtes ici · {NOW}</p>
	{#each QUINTES as y (y)}{@render side(`quinte:${y}`, '5 ans', row(y), 1)}{/each}
	{#each DIZAINES as y (y)}{@render side(`dizaine:${y}`, '10 ans', `${row(y)} / ${row(y + 9) + 1}`, 7)}{/each}
	<div class="couleurs">
		{@render side('couleur:passe', 'Passé', 1, 1)}
		{@render side('couleur:futur', 'Futur', 1, 2)}
	</div>
</div>

<style>
	.tapis {
		display: grid;
		grid-template-columns: 0.9fr repeat(5, 1fr) 0.9fr;
		gap: 3px;
	}
	.case,
	.zone {
		position: relative;
		appearance: none;
		border: var(--rule);
		border-radius: 0;
		min-height: 44px;
		padding: 0;
		font-family: var(--mono);
		font-size: 0.8rem;
		cursor: pointer;
	}
	.case:disabled,
	.zone:disabled {
		cursor: default;
	}
	.case.passe {
		background: var(--ink);
		color: var(--paper);
	}
	.case.futur {
		background: var(--vermilion);
		border-color: var(--vermilion);
		color: var(--paper);
	}
	.case.zero {
		background: var(--brass);
		color: var(--ink);
	}
	.zone {
		background: transparent;
		color: var(--ink);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		font-size: 0.68rem;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		line-height: 1.3;
	}
	.case:enabled:hover,
	.zone:enabled:hover {
		outline: 2px solid var(--ink);
		outline-offset: 1px;
		z-index: 1;
	}
	/* The global vermilion ring disappears on a vermilion pocket: paper inside, ink outside. */
	.case:focus-visible {
		outline: 3px solid var(--paper);
		outline-offset: -6px;
		box-shadow: 0 0 0 3px var(--ink);
		z-index: 2;
	}
	.ici {
		grid-row: 6;
		grid-column: 1 / -1;
		text-align: center;
		padding: 0.25rem 0;
		border-block: 2px solid var(--vermilion);
		color: var(--vermilion);
	}
	.couleurs {
		grid-row: 11;
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 3px;
	}
	.couleurs .zone:first-child {
		border-bottom: 5px solid var(--ink);
	}
	.couleurs .zone:last-child {
		border-bottom: 5px solid var(--vermilion);
	}
	/* The ball: a paper bead that walks the pockets, then lights the true year. */
	.case.ball::before {
		content: '';
		position: absolute;
		left: 3px;
		top: 3px;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: var(--paper);
		box-shadow: 0 0 0 1.5px var(--ink);
	}
	.done .case:not(.hit) {
		opacity: 0.45;
	}
	.case.hit {
		background: var(--paper);
		color: var(--ink);
		border: 3px solid var(--ink);
		font-size: 0.95rem;
	}
	.case.hit.futur {
		color: var(--vermilion);
		border-color: var(--vermilion);
	}
	.jeton {
		position: absolute;
		right: 2px;
		bottom: 2px;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: var(--paper);
		color: var(--ink);
		box-shadow: 0 0 0 1.5px var(--ink);
		font-size: 0.68rem;
		line-height: 1.15rem;
		text-align: center;
	}
	.tag {
		position: absolute;
		left: 2px;
		bottom: 2px;
		padding: 0 3px;
		background: var(--brass);
		color: var(--ink);
		font-size: 0.58rem;
		line-height: 1.4;
	}
</style>
