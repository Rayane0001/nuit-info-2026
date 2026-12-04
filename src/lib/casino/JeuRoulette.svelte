<script lang="ts">
	import Mise from './Mise.svelte';
	import type { Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';
	import { CHANCES, couleur, nom, retour, tirer, total, type Mises, type Pari } from './roue.ts';
	import TapisRoulette from './TapisRoulette.svelte';
	import { touche } from './touches.ts';

	let { partie }: { partie: Partie } = $props();
	let mises = $state<Mises>({});
	/** Two moments, two pictures: the mat to lay jetons, then the wheel alone with only what was staked written under it. */
	let vue = $state<'tapis' | 'roue'>('tapis');
	/** The bets of the coup being watched, and what each gave back once the ball has stopped. */
	let joues = $state<{ pari: Pari; mise: number; back: number | null }[]>([]);
	let sorti = $state<number | null>(null);
	let sortis = $state<number[]>([]);
	let etat = $state('Choisissez un jeton, puis cliquez une case du tapis.');
	const engage = $derived(total(mises));

	function poser(pari: Pari) {
		if (partie.busy) return;
		vue = 'tapis';
		if (partie.mise > partie.pile - engage) return void (etat = 'Il ne reste pas assez de jetons pour cette mise.');
		mises = { ...mises, [pari]: (mises[pari] ?? 0) + partie.mise };
		etat = `${partie.mise} sur ${nom(pari)}. Espace lance la bille.`;
		// A colour that keeps coming out tempts to bet for it or against it: the AI says what the wheel remembers of it.
		const serie = sortis.findIndex((n) => couleur(n) !== couleur(sortis[0]));
		const longue = serie < 0 ? sortis.length : serie;
		if ((pari === 'rouge' || pari === 'noir') && longue >= 3 && couleur(sortis[0]) !== 'vert') partie.avis = `L'IA remarque : le ${couleur(sortis[0])} est sorti ${longue} fois de suite. La roue n'a pas de mémoire : Rouge comme Noir gardent 18 chances sur 37, à ce coup comme aux autres.`;
	}

	function effacer() {
		if (partie.busy) return;
		mises = {};
		etat = 'Tapis vide. Choisissez un jeton, puis cliquez une case.';
	}

	function changer() {
		if (partie.busy) return;
		vue = 'tapis';
		etat = engage ? 'Vos mises sont restées sur le tapis : ajoutez, effacez, ou relancez.' : 'Choisissez un jeton, puis cliquez une case du tapis.';
	}

	async function lancer() {
		if (partie.busy) return;
		const played = mises;
		const staked = total(played);
		if (!staked) return void (etat = "Posez d'abord un jeton sur une case du tapis.");
		sorti = null;
		joues = (Object.entries(played) as [Pari, number][]).map(([pari, mise]) => ({ pari, mise, back: null }));
		vue = 'roue';
		partie.open(staked);
		etat = 'Rien ne va plus…';
		const n = tirer(partie.random);
		await partie.shows(partie.salle?.spinTo(n), 5);
		const back = retour(played, n);
		sorti = n;
		sortis = [n, ...sortis].slice(0, 8);
		joues = joues.map((j) => ({ ...j, back: retour({ [j.pari]: j.mise }, n) }));
		etat = `${n} ${couleur(n)}. ${back > staked ? `Gagné : +${back - staked} jetons.` : back === staked ? 'Mise rendue.' : back ? `Vous récupérez ${back} sur ${staked}.` : `Perdu : −${staked} jetons.`}`;
		partie.close(staked, back);
		// The same bets wait on the mat for the next coup, as long as the pile can pay them.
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
		else if (k === 'm') changer();
		else if (k === 'c' && vue === 'tapis' && !partie.busy) partie.demander('roulette');
		else if (k === 'backspace') effacer();
		else if (k === 'arrowleft' || k === 'arrowright') partie.changer(k === 'arrowleft' ? -1 : 1);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />

<p class="etat" aria-live="polite">{etat}</p>
{#if vue === 'tapis'}
	<TapisRoulette {mises} {sorti} fige={partie.busy} onpose={poser} />
	<div class="barre"><Mise {partie} reste={partie.pile - engage} /></div>
	<div class="barre">
		<span class="mono engage">Sur le tapis <strong>{engage}</strong></span>
		<button class="label-btn" disabled={partie.busy || !engage} onclick={effacer}>Effacer</button>
		<button class="label-btn" disabled={partie.busy} onclick={() => partie.demander('roulette')}><kbd>C</kbd> Conseil de l'IA</button>
		<button class="label-btn accent" disabled={partie.busy || !engage} onclick={lancer}><kbd>Espace</kbd> Lancer la bille</button>
		<!-- Always there, so nothing below it moves when the first number comes out. -->
		<span class="sortis mono" aria-label="Derniers numéros sortis">
			{#each sortis as n, i (sortis.length - i)}<span class={couleur(n)}>{n}<span class="sr-only"> {couleur(n)}</span></span>{:else}<span class="vide">—</span>{/each}
		</span>
	</div>
{:else}
	<!-- The ball is rolling: the mat steps aside for the wheel, and only what was staked stays written. -->
	<ul class="paris" aria-label="Vos mises">
		{#each joues as j (j.pari)}
			<li class:gagne={j.back} class:perdu={j.back === 0}>
				<span class="pose mono">{j.mise}</span>
				<span>{nom(j.pari)}</span>
				{#if j.back !== null}<strong class="mono">{j.back ? `gagné +${j.back - j.mise}` : 'perdu'}</strong>{/if}
			</li>
		{/each}
	</ul>
	<div class="barre">
		<button class="label-btn" disabled={partie.busy} onclick={changer}><kbd>M</kbd> Changer les mises</button>
		<button class="label-btn accent" disabled={partie.busy || !engage} onclick={lancer}><kbd>Espace</kbd> Relancer ces mises</button>
	</div>
{/if}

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
	.paris {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem;
		max-height: 7.5rem;
		margin: 0;
		padding: 2px;
		overflow-y: auto;
		list-style: none;
	}
	.paris li {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.3rem 0.7rem 0.3rem 0.35rem;
		background: #0f3d24;
		border: 1px solid var(--brass);
		color: #f5f0e6;
	}
	.paris .pose {
		display: grid;
		place-items: center;
		min-width: 1.9rem;
		height: 1.9rem;
		padding: 0 0.25rem;
		border-radius: 1rem;
		background: var(--brass);
		border: 2px dashed #141413;
		color: #141413;
		font-size: 0.8rem;
	}
	.paris strong {
		font-weight: 400;
		font-size: 0.78rem;
		text-transform: uppercase;
	}
	/* A bet that won is ringed and says so; one that lost fades and says so too. */
	.gagne {
		box-shadow: 0 0 0 2px var(--brass);
	}
	.gagne strong {
		color: var(--brass);
	}
	.perdu {
		opacity: 0.6;
		border-style: dashed;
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
