<script lang="ts">
	import { MISES, type Partie } from './partie.svelte.ts';

	/** `reste`: what the pile can still pay, when part of it already lies on the table. */
	let { partie, reste = partie.pile, fige = partie.busy }: { partie: Partie; reste?: number; fige?: boolean } = $props();
	const id = $props.id();
	let erreur = $state('');

	/** A typed stake is taken as it is or refused with the reason: never rounded, never clamped behind the visitor's back. */
	function saisir(e: Event) {
		const champ = e.currentTarget as HTMLInputElement;
		const texte = champ.value.trim();
		// An empty field is a stake being typed, not a stake of nothing.
		if (texte === '') return void (erreur = '');
		// Digits only: « 5e1 » or « 0x32 » are numbers to a computer, not to a visitor.
		erreur = /^\d+$/.test(texte) && partie.miser(Number(texte), reste) ? '' : `Une mise est un nombre entier, de 1 à ${reste}.`;
	}

	function quitter(e: Event) {
		(e.currentTarget as HTMLInputElement).value = String(partie.mise);
		erreur = '';
	}
</script>

<!-- The stake is typed, or chosen as at a real table: by picking up a jeton of that value. -->
<span class="mise" role="group" aria-label="Votre mise : tapez un montant, prenez un jeton, ou flèches gauche et droite">
	<label class="mono" for={id}>Mise</label>
	<input
		{id}
		class="mono"
		type="text"
		inputmode="numeric"
		autocomplete="off"
		maxlength="6"
		value={partie.mise}
		disabled={fige || reste < 1}
		aria-invalid={erreur ? 'true' : undefined}
		aria-describedby={erreur ? `${id}-erreur` : undefined}
		oninput={saisir}
		onblur={quitter}
		onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
	/>
	<span class="jetons">
		{#each MISES as m (m)}
			<button class="jeton j{m}" aria-pressed={partie.mise === m} disabled={fige || m > reste} onclick={() => partie.miser(m, reste)} aria-label="Jeton de {m}"><span>{m}</span></button>
		{/each}
	</span>
	<button class="label-btn tapis" aria-pressed={partie.mise === reste && !MISES.includes(reste)} disabled={fige || reste < 1} onclick={() => partie.miser(reste, reste)} aria-label="Tapis : miser tout, {reste} jetons">Tapis</button>
	{#if erreur}<span class="erreur" id="{id}-erreur" role="alert">{erreur}</span>{/if}
</span>

<style>
	.mise {
		position: relative;
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		padding-right: 0.4rem;
	}
	.jetons {
		display: contents;
	}
	/* A text field that takes digits, not a number field: there the up arrow and the mouse wheel change the amount
	   by one behind the visitor's back, and a stake of 50 becomes 51. */
	input {
		width: 4.6rem;
		min-height: 44px;
		padding: 0 0.5rem;
		background: var(--paper);
		color: var(--brass);
		border: 1px solid var(--ink);
		border-radius: 0;
		font-size: 1.15rem;
		text-align: center;
	}
	input:focus-visible {
		outline: 2px solid var(--brass);
		outline-offset: 2px;
	}
	input[aria-invalid='true'] {
		border-color: var(--vermilion);
		color: var(--vermilion);
	}
	input:disabled {
		opacity: 0.45;
	}
	.jeton {
		--c: #f5f0e6;
		--t: #141413;
		appearance: none;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		/* The striped rim of a casino jeton, around a plain face that carries its value. */
		background: radial-gradient(circle, var(--c) 0 56%, transparent 57%), repeating-conic-gradient(#f5f0e6 0 18deg, var(--c) 18deg 45deg);
		box-shadow: 0 2px 0 rgb(0 0 0 / 0.6), inset 0 0 0 2px rgb(20 20 19 / 0.35);
		color: var(--t);
		font-family: var(--mono);
		font-size: 0.85rem;
		cursor: pointer;
		transition: transform 0.12s;
	}
	.jeton span {
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		margin: auto;
		border-radius: 50%;
		border: 1px dashed currentColor;
	}
	.j10 {
		--c: #c9332b;
		--t: #fff;
	}
	.j25 {
		--c: #1f7a45;
		--t: #fff;
	}
	.j50 {
		--c: #141413;
		--t: #c9a85a;
	}
	.jeton:hover:not(:disabled) {
		transform: translateY(-3px);
	}
	/* The jeton in hand is lifted and ringed: a change of place and of outline, not only of colour. */
	.jeton[aria-pressed='true'] {
		transform: translateY(-7px) scale(1.12);
		box-shadow: 0 0 0 3px var(--paper), 0 0 0 5px var(--brass), 0 8px 0.9rem rgb(201 168 90 / 0.55);
	}
	.jeton:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
	.tapis {
		padding-inline: 0.7em;
	}
	/* The reason a stake was refused, in a slip above the field. It takes no room and lets a click through:
	   the table must not move under the pointer when the slip comes or goes. */
	.erreur {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.4rem);
		transform: translateX(-50%);
		width: max-content;
		max-width: min(24rem, 92vw);
		padding: 0.3rem 0.7rem;
		background: var(--paper);
		border: 1px solid var(--vermilion);
		color: var(--vermilion);
		text-align: center;
		pointer-events: none;
	}
	/* On a phone: the amount and the Tapis on one line, the four jetons in a row under it, never one left alone on a third. */
	@media (max-width: 44rem) {
		.mise {
			padding-right: 0;
		}
		.jetons {
			display: flex;
			flex-basis: 100%;
			justify-content: center;
			gap: 0.45rem;
			order: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.jeton {
			transition: none;
		}
	}
</style>
