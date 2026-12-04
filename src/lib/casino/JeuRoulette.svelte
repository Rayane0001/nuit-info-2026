<script lang="ts">
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { CHANCES, couleur, nom, retour, tirer, total, type Mises, type Pari } from './roue.ts';
	import TapisRoulette from './TapisRoulette.svelte';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	let mises = $state<Mises>({});
	let sorti = $state<number | null>(null);
	let sortis = $state<number[]>([]);
	let etat = $state('Choisissez un jeton, puis cliquez une case du tapis.');
	const engage = $derived(total(mises));

	function poser(pari: Pari) {
		if (partie.busy) return;
		if (partie.mise > partie.pile - engage) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		mises = { ...mises, [pari]: (mises[pari] ?? 0) + partie.mise };
		etat = `${partie.mise} sur ${nom(pari)}. Espace lance la bille.`;
	}

	function effacer() {
		if (partie.busy) return;
		mises = {};
		etat = 'Tapis vide. Choisissez un jeton, puis cliquez une case.';
	}

	async function lancer() {
		if (partie.busy) return;
		const played = mises;
		const staked = total(played);
		if (!staked) return void (etat = "Posez d'abord un jeton sur une case du tapis.");
		sorti = null;
		partie.open(staked);
		etat = 'Rien ne va plus…';
		const n = tirer(partie.random);
		await partie.shows(partie.salle?.spinTo(n), 5);
		const back = retour(played, n);
		sorti = n;
		sortis = [n, ...sortis].slice(0, 8);
		etat = `${n} ${couleur(n)}. ${back > staked ? `Gagné : +${back - staked} jetons.` : back === staked ? 'Mise rendue.' : back ? `Vous récupérez ${back} sur ${staked}.` : `Perdu : −${staked} jetons.`}`;
		partie.close(staked, back);
		// The same bets stay on the mat for the next coup, as long as the pile can pay them: nothing to lay again, nothing that moves.
		if (staked > partie.pile) mises = {};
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
		const chance = CHANCES[Number(k) - 1];
		if (chance) poser(chance);
		else if (k === 'go') lancer();
		else if (k === 'backspace') effacer();
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
<TapisRoulette {mises} {sorti} fige={partie.busy} onpose={poser} />
<div class="barre">
	<Mise {partie} reste={partie.pile - engage} />
	<span class="mono engage">Sur le tapis <strong>{engage}</strong></span>
	<button class="label-btn" disabled={partie.busy || !engage} onclick={effacer}>Effacer</button>
	<button class="label-btn accent" disabled={partie.busy || !engage} onclick={lancer}><kbd>Espace</kbd> Lancer la bille</button>
	<!-- Always there, so nothing below it moves when the first number comes out. -->
	<span class="sortis mono" aria-label="Derniers numéros sortis">
		{#each sortis as n, i (sortis.length - i)}<span class={couleur(n)}>{n}<span class="sr-only"> {couleur(n)}</span></span>{:else}<span class="vide">—</span>{/each}
	</span>
</div>

<style>
	.engage {
		min-width: 9.5rem;
	}
	.sortis {
		display: flex;
		gap: 0.25rem;
		min-width: 6rem;
	}
	.sortis > span {
		min-width: 1.9rem;
		padding: 0.1rem 0.3rem;
		text-align: center;
		color: #f5f0e6;
		border: 1px solid rgb(245 240 230 / 0.5);
	}
	/* The newest number stands out; the older ones fade back. */
	.sortis > span:not(:first-child) {
		opacity: 0.6;
	}
	.rouge {
		background: #b52a23;
	}
	.noir {
		background: #141413;
	}
	.vert {
		background: #1f7a45;
	}
	.sortis .vide {
		border-style: dashed;
		opacity: 0.5;
	}
	/* On a phone: the jetons, then what lies on the mat beside the last numbers, then the two buttons side by side. */
	@media (max-width: 44rem) {
		.engage {
			min-width: 0;
		}
		.sortis {
			min-width: 0;
		}
		.sortis > span:nth-child(n + 5) {
			display: none;
		}
		.barre > button {
			order: 1;
		}
	}
</style>
