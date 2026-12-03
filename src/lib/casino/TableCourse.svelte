<script lang="ts">
	import type { Card } from '#lib/roulette.ts';
	import Bilan from './Bilan.svelte';
	import { GAGNANT, MAX_STAKE, TIERCE, aiPick, arrival, paysRace, runners } from './jeux.ts';
	import { ask, plural, signature, type Answer, type Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';

	let { partie }: { partie: Partie } = $props();
	/** Lane colours match the three runners in the room; the lane number says the same thing without colour. */
	const LANES = ['var(--vermilion)', 'var(--ink)', 'var(--brass)'];
	const RANKS = ['1er', '2e', '3e'];
	type Result = { cards: Card[]; order: string[]; picks: string[]; stake: number; ai: string | null; aiYears: (number | null)[]; back: number; total: number };

	let cards = $state.raw<Card[]>([]);
	let answers = $state<Answer[] | null>(null);
	let failure = $state<string | null>(null);
	let picks = $state<string[]>([]);
	let stake = $state(1);
	let withAI = $state(true);
	let result = $state<Result | null>(null);

	const open = $derived(!result && !partie.busy);
	const ai = $derived(answers && aiPick(cards, answers));
	const mine = $derived(picks.length ? Math.min(stake, MAX_STAKE, partie.pile) : 0);
	const aiBet = $derived(withAI && ai && partie.pile - mine >= 1 ? ai.id : null);
	const lane = (id: string, among = cards) => among.findIndex((c) => c.id === id) + 1;

	function line() {
		const dealt = runners(partie.seed * 17 + partie.played);
		cards = dealt;
		picks = [];
		answers = null;
		failure = null;
		result = null;
		partie.salle?.lineUp();
		Promise.all(dealt.map((c) => ask(c.id)))
			.then((a) => cards === dealt && (answers = a))
			.catch((e) => (failure = e.message));
	}
	line();

	$effect(() => {
		partie.salle?.talk(open && !!answers);
	});

	/** Tap the runners in the order you expect them: one tap bets on the winner, a second completes the tiercé. */
	function pick(id: string) {
		const at = picks.indexOf(id);
		const next = at >= 0 ? picks.slice(0, at) : [...picks, id];
		picks = next.length === 2 ? [...next, cards.find((c) => !next.includes(c.id))!.id] : next;
		partie.said = picks.length ? `Votre ordre : ${picks.map((p, i) => `${RANKS[i]} couloir ${lane(p)}`).join(', ')}.` : 'Aucun coureur choisi.';
	}

	async function start() {
		if (!open || !answers) return;
		const total = mine + (aiBet ? 1 : 0);
		if (!total) return (partie.said = "Choisissez un coureur, ou laissez l'IA miser.");
		const order = arrival(cards);
		partie.open(total);
		partie.said = 'Les paris sont partis.';
		await partie.shows(partie.salle?.race(cards.map((c) => order.indexOf(c.id))), 7);
		const back = mine * paysRace(picks, cards) + (aiBet ? paysRace([aiBet], cards) : 0);
		result = { cards, order, picks, stake: mine, ai: aiBet, aiYears: answers.map((a) => a.annee), back, total };
		partie.said = `Arrivée : ${order.map((id, i) => `${RANKS[i]} couloir ${lane(id)}`).join(', ')}. ${back ? `${plural(back)} reviennent dans la pile commune.` : 'Mise perdue.'}`;
		await partie.close(total, back);
	}

	function onpart(part: Part) {
		if (!open) return;
		if (part.kind === 'coureur') pick(cards[part.n].id);
		else if (part.kind === 'depart') start();
	}
	// The same moves, made on the machine itself in the room.
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});
</script>

{#if result}
	{@const r = result}
	{@const first = r.cards.find((c) => c.id === r.order[0])!}
	<article class="cartel" aria-labelledby="course-title">
		<p class="annee"><span class="mono">Premier sur la ligne</span> {first.year}</p>
		<h1 id="course-title">{first.title}</h1>
		<p>{first.text}</p>
		<ol class="couloirs">
			{#each r.order as id, i (id)}
				{@const c = r.cards.find((x) => x.id === id)!}
				<li>
					<span class="dossard" style:--lane={LANES[lane(id, r.cards) - 1]}>{lane(id, r.cards)}</span>
					<p><span class="mono">{RANKS[i]} · {c.year}</span><br />{c.title} <a class="mono" href={c.source} target="_blank" rel="noopener">Source ↗</a></p>
				</li>
			{/each}
		</ol>
		<ul class="comptes">
			{#if r.picks.length}
				{@const back = r.stake * paysRace(r.picks, r.cards)}
				<li class:win={back > 0}>
					<span>Vous · {r.picks.length === 1 ? `gagnant, couloir ${lane(r.picks[0], r.cards)}` : `tiercé ${r.picks.map((p) => lane(p, r.cards)).join(' – ')}`} · {plural(r.stake)}</span>
					<span class="mono">{back ? `×${r.picks.length === 1 ? GAGNANT : TIERCE} → ${back}` : 'perdu'}</span>
				</li>
			{/if}
			<li class:win={r.ai && paysRace([r.ai], r.cards) > 0}>
				<span>L'IA avait daté : {r.cards.map((c, i) => `couloir ${i + 1}, ${r.aiYears[i] ?? 'aucune année'}`).join(' ; ')}</span>
				<span class="mono">{r.ai ? (paysRace([r.ai], r.cards) ? `×${GAGNANT} → ${GAGNANT}` : 'perdu') : "n'a pas misé"}</span>
			</li>
		</ul>
		<Bilan {partie} back={r.back} total={r.total} onnext={line} />
	</article>
{:else}
	<p class="mono">Course des paris · trois paris tenus</p>
	<h1>Lequel a été tenu le premier ?</h1>
	<p>Touchez les coureurs dans l'ordre d'arrivée que vous prévoyez. Un seul : pari sur le gagnant, ×{GAGNANT}. Un deuxième : tiercé dans l'ordre, ×{TIERCE}. L'arrivée n'est pas tirée au sort : c'est l'ordre des dates.</p>
	{#if partie.salle}<p class="mono note">Dans la salle : cliquez un coureur pour le placer, la ligne rouge pour donner le départ.</p>{/if}
	<ol class="couloirs">
		{#each cards as c, i (c.id)}
			{@const at = picks.indexOf(c.id)}
			<li>
				<span class="dossard" style:--lane={LANES[i]}>{i + 1}</span>
				<p>{c.title}</p>
				<button class="label-btn" aria-pressed={at >= 0} disabled={!open} onclick={() => pick(c.id)} aria-label="Couloir {i + 1}, {c.title} : {at >= 0 ? `${RANKS[at]}, retirer` : `placer ${RANKS[picks.length] ?? ''}`}">{at >= 0 ? RANKS[at] : 'Placer'}</button>
			</li>
		{/each}
	</ol>
	<section class="ia" aria-label="La proposition de l'IA">
		{#if answers}
			<blockquote>« {ai ? `Je mets un jeton sur le couloir ${lane(ai.id)}. Ma datation la moins sûre : ${ai.confiance} %.` : 'Je passe : je ne sais pas les départager.'} »</blockquote>
			<p class="mono by">{signature(answers)}</p>
			{#if ai}
				<button class="label-btn" aria-pressed={withAI} disabled={!open} onclick={() => (withAI = !withAI)}>{withAI ? "L'IA mise 1 jeton de la pile" : "L'IA ne mise pas"}</button>
			{/if}
		{:else if failure}
			<p class="todo" role="alert">La piste est fermée : {failure}</p>
		{:else}
			<p class="mono">L'IA date les trois coureurs…</p>
		{/if}
	</section>
	<div class="actions" role="group" aria-label="Votre mise">
		<p class="mono">Votre mise · {picks.length === 0 ? 'aucun pari' : picks.length === 1 ? `gagnant ×${GAGNANT}` : `tiercé ×${TIERCE}`}</p>
		{#each Array.from({ length: MAX_STAKE }, (_, i) => i + 1) as n (n)}
			<button class="label-btn" aria-pressed={Math.min(stake, partie.pile) === n} disabled={!open || n > partie.pile} onclick={() => (stake = n)}>{plural(n)}</button>
		{/each}
	</div>
	<div class="actions">
		<button class="label-btn accent" disabled={!answers || !open} onclick={start}>Départ</button>
	</div>
{/if}

<style>
	.couloirs {
		list-style: none;
		margin: 0;
		padding: 0;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.couloirs li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.7rem;
	}
	.dossard {
		width: 2rem;
		height: 2rem;
		display: grid;
		place-items: center;
		font-family: var(--mono);
		color: var(--paper);
		background: var(--lane);
	}
</style>
