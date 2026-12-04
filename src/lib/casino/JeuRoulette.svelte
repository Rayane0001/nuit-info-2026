<script lang="ts">
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { NOMS, couleur, nom, retour, tirer, total, type Chance, type Mises, type Pari } from './roue.ts';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	/** The four bets a first-timer understands at once; the number covers the rest. */
	const SIMPLES: Chance[] = ['rouge', 'noir', 'pair', 'impair'];
	let mises = $state<Mises>({});
	let dernieres = $state<Mises>({});
	let numero = $state(17);
	let sortis = $state<number[]>([]);
	let etat = $state('Faites vos jeux : Rouge, Noir, Pair, Impair ou un numéro.');
	const engage = $derived(total(mises));
	const rejouable = $derived(!engage && total(dernieres) > 0 && total(dernieres) <= partie.pile);

	function poser(pari: Pari) {
		if (partie.busy) return;
		if (partie.mise > partie.pile - engage) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		mises = { ...mises, [pari]: (mises[pari] ?? 0) + partie.mise };
		etat = `Mises : ${(Object.entries(mises) as [Pari, number][]).map(([p, m]) => `${nom(p)} ${m}`).join(', ')}.`;
	}

	async function lancer() {
		if (partie.busy) return;
		// Nothing on the table: the same bets as last time, so one key replays a coup.
		if (rejouable) mises = { ...dernieres };
		const played = mises;
		const staked = total(played);
		if (!staked) return void (etat = "Posez d'abord une mise : Rouge, Noir, Pair, Impair ou un numéro.");
		partie.open(staked);
		etat = 'Rien ne va plus…';
		const n = tirer(partie.random);
		await partie.shows(partie.salle?.spinTo(n), 5);
		const back = retour(played, n);
		sortis = [n, ...sortis].slice(0, 8);
		etat = `${n} ${couleur(n)}. ${back > staked ? `Gagné : +${back - staked} jetons.` : back === staked ? 'Mise rendue.' : back ? `Vous récupérez ${back} sur ${staked}.` : `Perdu : −${staked} jetons.`}`;
		dernieres = played;
		mises = {};
		partie.close(staked, back);
	}

	const onpart = (part: Part) => (part.kind === 'case' ? poser(`n${part.n}`) : part.kind === 'lancer' && lancer());
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});

	function key(e: KeyboardEvent) {
		const k = touche(e, partie.pause);
		const simple = SIMPLES[Number(k) - 1];
		if (simple) poser(simple);
		else if (k === 'go') lancer();
		else if (k === 'backspace' && !partie.busy) mises = {};
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
{#if sortis.length}
	<p class="sortis mono"><span class="sr-only">Derniers numéros sortis :</span>{#each sortis as n, i (sortis.length - i)}<span class={couleur(n)}>{n}<span class="sr-only"> {couleur(n)}</span></span>{/each}</p>
{/if}
<div class="barre">
	<Mise {partie} />
	{#each SIMPLES as c, i (c)}
		<button class="label-btn pari" disabled={partie.busy} onclick={() => poser(c)}><kbd>{i + 1}</kbd> <span class="puce {c}"></span>{NOMS[c]}{#if mises[c]}<strong> {mises[c]}</strong>{/if}</button>
	{/each}
	<span class="plein">
		<label class="mono">N° <input type="number" min="0" max="36" bind:value={numero} disabled={partie.busy} /></label>
		<button class="label-btn" disabled={partie.busy || !(numero >= 0 && numero <= 36 && Number.isInteger(numero))} onclick={() => poser(`n${numero}`)}>Numéro ×36{#if mises[`n${numero}`]}<strong> {mises[`n${numero}`]}</strong>{/if}</button>
	</span>
	{#if engage}<button class="label-btn" disabled={partie.busy} onclick={() => (mises = {})}>Effacer</button>{/if}
	<button class="label-btn accent" disabled={partie.busy || (!engage && !rejouable)} onclick={lancer}><kbd>Espace</kbd> {rejouable ? 'Rejouer la même mise' : 'Lancer la bille'}</button>
</div>

<style>
	.sortis {
		display: flex;
		gap: 0.3rem;
		justify-content: center;
	}
	.sortis > span {
		min-width: 1.9rem;
		padding: 0.1rem 0.3rem;
		text-align: center;
		color: #f5f0e6;
		border: 1px solid rgb(245 240 230 / 0.5);
	}
	/* The newest number stands out; the older ones fade back. */
	.sortis > span:not(:nth-child(2)) {
		opacity: 0.6;
	}
	.rouge {
		background: #c9332b;
	}
	.noir {
		background: #141413;
	}
	.vert {
		background: #1f7a45;
	}
	.puce {
		display: inline-block;
		width: 0.7em;
		height: 0.7em;
		margin-right: 0.35em;
		border: 1px solid currentColor;
	}
	.puce:is(.pair, .impair) {
		display: none;
	}
	.plein {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	input {
		width: 3.4rem;
		padding: 0.45rem 0.3rem;
		font: inherit;
		color: var(--ink);
		background: var(--paper);
		border: var(--rule);
	}
</style>
