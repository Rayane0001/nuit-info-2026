<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { PASTILLE_KEY } from '#lib/bluff.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import { LAST, MAX_PER_TOUR, NOW, POCKETS, START, TOURS, ZERO, aiZone, colourOf, consigne, draw, enregistrement, label, pays, place, settle, staked, summary, take, type Bets, type Guess, type Tour } from '#lib/roulette.ts';
	import Tapis from '#lib/components/Tapis.svelte';

	type Played = Guess & { by: 'ia' | 'enregistre'; model: string; reason?: string };
	const SAYS = { plein: 'un plein : une seule année', quinte: 'une rangée : cinq années', dizaine: 'une dizaine : dix années', couleur: 'une couleur : vingt années' };
	const NATURE = { reussite: 'Exposition permanente', hasard: 'Hasard heureux', souvenir: 'Souvenir de 2046 · pas encore arrivé' };
	const plural = (n: number) => `${n} jeton${n > 1 ? 's' : ''}`;
	const newSeed = () => 1 + Math.floor(Math.random() * 9999);

	const asked = Number(page.url.searchParams.get('donne'));
	// A random deal is drawn in the browser only: drawn on the server too, the two would not match.
	let seed = $state<number | null>(Number.isInteger(asked) && asked > 0 ? asked : null);
	let tours = $state<Tour[]>([]);
	let pile = $state(START);
	let aiPile = $state(START);
	let bets = $state<Bets>({});
	let phase = $state<'mise' | 'bille' | 'cartel'>('mise');
	let guess = $state<Played | null>(null);
	let failure = $state<string | null>(null);
	let ball = $state<number | null>(null);
	let said = $state('');
	let cartel = $state<HTMLElement>();

	const cards = $derived(seed === null ? [] : draw(seed));
	const last = $derived(phase === 'cartel' ? tours.at(-1)! : null);
	const card = $derived(last?.card ?? cards[tours.length]);
	const sealed = $derived(guess && aiZone(guess));
	const over = $derived(phase === 'cartel' && (tours.length === TOURS || pile === 0));
	const stats = $derived(summary(tours));
	const won = $derived(over && pile > START);
	const exact = (t: Tour) => (aiZone(t.guess) ? t.guess.annee === t.card.year : null);

	$effect(() => {
		seed ??= newSeed();
	});

	$effect(() => {
		if (!card || phase !== 'mise') return;
		const { id, title } = card;
		guess = null;
		failure = null;
		api<Played>(`/api/dates?carte=${id}`)
			.then((g) => {
				if (card?.id !== id) return;
				guess = g;
				said = `Carte ${tours.length + 1} sur ${TOURS} : ${title}. L'IA : ${saysAI(g)}`;
			})
			.catch((e) => (failure = e.message));
	});

	$effect(() => {
		if (won) localStorage.setItem(PASTILLE_KEY, '1');
	});

	function saysAI(g: Guess) {
		const zone = aiZone(g);
		return zone ? `Je mise ${SAYS[zone.split(':')[0] as keyof typeof SAYS]}. Sûre à ${g.confiance} %.` : 'Je passe : je ne sais pas dater cela.';
	}

	function put(zone: string) {
		const next = place(bets, zone, pile);
		if (next === bets) return (said = `Pas plus de ${plural(Math.min(MAX_PER_TOUR, pile))} par carte.`);
		bets = next;
		sound.play('jeton');
		said = `${label(zone)} : ${plural(bets[zone])}. Il vous en reste ${pile - staked(bets)}.`;
	}

	function remove(zone: string) {
		bets = take(bets, zone);
		said = `Jeton repris sur ${label(zone)}.`;
	}

	async function spin() {
		if (!card || !guess || phase !== 'mise') return;
		const [c, g] = [card, guess];
		phase = 'bille';
		said = 'Rien ne va plus.';
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
			const from = POCKETS.indexOf(c.year) - 16 + POCKETS.length;
			for (let i = 0; i < 16; i++) {
				ball = POCKETS[(from + i) % POCKETS.length];
				await new Promise((r) => setTimeout(r, 50 + i * i));
			}
		}
		ball = c.year;
		const tour = { card: c, guess: g, bets, back: 0 };
		tour.back = settle(bets, c.year, exact(tour));
		pile += tour.back - staked(bets);
		const zone = aiZone(g);
		if (zone) aiPile += settle({ [zone]: 1 }, c.year, null) - 1;
		tours = [...tours, tour];
		bets = {};
		phase = 'cartel';
		said = `La bille s'arrête sur ${c.year}. ${tour.back ? `Vous reprenez ${plural(tour.back)}.` : staked(tour.bets) ? 'Mise perdue.' : ''}`;
		if (tours.length === TOURS || pile === 0) sound.play('fin');
		await tick();
		cartel?.focus();
	}

	function next() {
		ball = null;
		phase = 'mise';
	}

	function again() {
		tours = [];
		pile = aiPile = START;
		bets = {};
		seed = newSeed();
		next();
	}

	/** Chosen from what was measured in this game, never written in advance. */
	const moral = $derived.by(() => {
		const s = stats;
		const past = s.dated === 0 ? "L'IA n'a daté aucune carte." : s.exact === s.dated ? 'Ce qui est déjà écrit, elle le savait.' : `Même sur ce qui est écrit, elle s'est trompée ${s.dated - s.exact} fois : une confiance n'est pas une preuve.`;
		const future = s.passedOnFuture === s.future ? 'Ce qui reste à écrire, elle ne le mise pas : ce pari-là est le vôtre.' : "Elle a daté un souvenir qui n'a pas encore eu lieu : devant le futur, elle parie comme vous.";
		return `${past} ${future}`;
	});
</script>

<svelte:head><title>Faites vos dates — Salle des hasards heureux — Inventaire avant oubli</title></svelte:head>

<main>
	<p class="mono kicker"><a href="/hasards">← Salle des hasards heureux</a> · Collection insolite · Seconde table</p>
	<h1>Faites vos dates</h1>
	<p class="intro">Le croupier tire une œuvre du musée. La bille ne tombe pas au hasard : elle s'arrête sur sa date. Une IA mise à l'aveugle, à votre table.</p>

	<p class="mono status">
		<span>Carte {Math.min(tours.length + (last ? 0 : 1), TOURS)} / {TOURS}</span>
		<span>Vos jetons <strong>{pile - staked(bets)}</strong></span>
		<span>L'IA <strong>{aiPile}</strong></span>
		{#if seed}<span>Donne n° {seed}</span>{/if}
		<button class="label-btn" aria-pressed={sound.on} onclick={() => sound.toggle()}>Son</button>
	</p>
	<p class="sr-only" aria-live="polite">{said}</p>

	{#if !card}
		<p class="mono">Le croupier bat les cartes…</p>
	{:else}
		<div class="table">
			<div class="col">
				{#if last}
					{@const t = last}
					{@const ia = aiZone(t.guess)}
					<article class="carte ouverte" tabindex="-1" bind:this={cartel} aria-labelledby="carte-title">
						<p class="mono">{NATURE[t.card.kind]}</p>
						<p class="annee {colourOf(t.card.year) ?? 'zero'}"><span class="mono">La bille s'arrête sur</span> {t.card.year}</p>
						<h2 id="carte-title">{t.card.title}</h2>
						<p>{t.card.text}</p>
						{#if t.card.deja}<p class="deja">Déjà en cours en 2026 : {t.card.deja}</p>{/if}
						<a class="mono" href={t.card.source} target="_blank" rel="noopener">Source ↗</a>

						<ul class="comptes">
							{#each Object.entries(t.bets) as [zone, n] (zone)}
								{@const back = settle({ [zone]: n }, t.card.year, exact(t))}
								<li class:win={back > n}><span>{label(zone)} · {plural(n)}</span> <span class="mono">{back > n ? `×${pays(zone)} → ${back}` : back ? 'rendu' : 'perdu'}</span></li>
							{:else}
								<li><span>Vous n'aviez rien misé.</span></li>
							{/each}
							<li class:win={ia && settle({ [ia]: 1 }, t.card.year, null) > 0}>
								<span>L'IA avait écrit : <strong>{t.guess.annee ?? 'aucune année'}</strong>{ia ? ` · ${label(ia)}` : ''}</span>
								<span class="mono">{ia ? (settle({ [ia]: 1 }, t.card.year, null) ? `×${pays(ia)} → ${pays(ia)}` : 'perdu') : 'passe'}</span>
							</li>
						</ul>
						<blockquote>« {t.guess.phrase} »</blockquote>
						{#if over}
							<p class="mono">Dernière carte : le bilan est plus bas.</p>
						{:else}
							<button class="label-btn accent" onclick={next}>Carte suivante</button>
						{/if}
					</article>
				{:else}
					<article class="carte" aria-labelledby="carte-title">
						<p class="mono">Carte tirée · sans sa date</p>
						<h2 id="carte-title">{card.title}</h2>
						<p class="quand">En quelle année ?</p>
					</article>

					<section class="ia" aria-label="La mise de l'IA">
						{#if guess}
							<blockquote>« {saysAI(guess)} »</blockquote>
							<p class="mono by">
								{guess.by === 'ia' ? `— l'IA, en direct (${guess.model})` : `— partie enregistrée (${guess.model}) : modèle en direct indisponible`}{sealed ? ' · mise scellée, ouverte avec la bille' : ''}
							</p>
							{#if sealed}
								<div class="cote">
									<span class="mono">Parier sur elle ×2</span>
									{#each ['ia:oui', 'ia:non'] as zone (zone)}
										<button class="label-btn" disabled={phase !== 'mise'} onclick={() => put(zone)}>{label(zone)}{bets[zone] ? ` · ${bets[zone]}` : ''}</button>
									{/each}
								</div>
							{/if}
						{:else if failure}
							<p class="todo" role="alert">La table est fermée : {failure}</p>
						{:else}
							<p class="mono">L'IA regarde la carte…</p>
						{/if}
					</section>
				{/if}
			</div>

			<div class="col">
				<Tapis bets={last?.bets ?? bets} open={phase === 'mise'} {ball} hit={last?.card.year ?? null} ai={last ? aiZone(last.guess) : null} onput={put} ontake={remove} />
				{#if !last}
					<div class="mises">
						<p class="mono">Vos mises · {staked(bets)} / {Math.min(MAX_PER_TOUR, pile)}</p>
						{#each Object.entries(bets) as [zone, n] (zone)}
							<button class="label-btn" disabled={phase !== 'mise'} onclick={() => remove(zone)} aria-label="Reprendre un jeton sur {label(zone)}">{label(zone)} × {n} <span aria-hidden="true">✕</span></button>
						{/each}
						<button class="label-btn accent" disabled={!guess || phase !== 'mise'} onclick={spin}>Rien ne va plus</button>
					</div>
				{/if}
			</div>
		</div>
	{/if}

	{#if over}
		<section class="bilan" aria-labelledby="bilan-title">
			<h2 id="bilan-title">Les jeux sont faits.</h2>
			<p>Vous repartez avec {plural(pile)}, l'IA avec {aiPile}.</p>
			<p>
				{#if stats.dated}Quand elle a donné une année, l'IA se disait sûre à <strong>{stats.confidence} %</strong> en moyenne : elle a eu l'année exacte <strong>{stats.exact} fois sur {stats.dated}</strong>.{/if}
				{#if stats.passed}Elle a passé {stats.passed} fois, dont {stats.passedOnFuture} sur les {stats.future} souvenirs de 2046.{/if}
			</p>
			<p class="moral">{moral}</p>
			{#if won}
				<p class="prize"><span class="dot"></span> Pastille d'honneur : elle est épinglée à votre billet, dans le couloir.</p>
			{:else}
				<p>La pastille d'honneur se gagne en quittant la table avec plus de {START} jetons.</p>
			{/if}
			<div class="mises">
				<button class="label-btn accent" onclick={again}>Nouvelle donne</button>
				<a class="label-btn" href="?donne={seed}" data-sveltekit-reload>Rejouer la donne n° {seed}</a>
				<a class="label-btn" href="/">Retour au couloir</a>
			</div>
		</section>
	{/if}

	<details>
		<summary>Règles de la maison</summary>
		<ul>
			<li>41 cases : {ZERO}, le zéro, vingt années déjà écrites, vingt qui restent à écrire. Jusqu'à {MAX_PER_TOUR} jetons par carte, {TOURS} cartes, {START} jetons au départ. Mise comprise : une année ×40, une rangée de cinq ans ×8, dix ans ×4, passé ou futur ×2.</li>
			<li>Le zéro, {ZERO}, n'a pas de couleur : seul un plein le touche. C'est l'avantage de la maison, comme sur une vraie roulette.</li>
			<li>La bille ne tombe pas au hasard : elle s'arrête sur l'année vraie, sourcée sur le cartel. La seule incertitude, c'est ce que vous savez. Les années après {NOW} sont des souvenirs de {LAST}, pas des faits.</li>
			<li>Parier sur l'IA paie ×2 ; la mise est rendue si elle passe.</li>
			<li>Même numéro de donne, mêmes cartes : la table ne triche pas.</li>
			<li>Aucun argent. Les jetons ne s'achètent pas, ne s'échangent pas et ne quittent pas cette page. Pas de compte à rebours, pas de relance, pas de « presque gagné ».</li>
		</ul>
	</details>
	<details>
		<summary>Comment joue l'IA</summary>
		<p>Elle ne reçoit que l'intitulé de la carte : ni l'année, ni la source, ni vos mises. Sa consigne, mot pour mot :</p>
		<blockquote class="consigne">{consigne}</blockquote>
		<p>Sa règle de mise est fixe et publique. Sûre à 90 % ou plus : un plein. De 70 à 89 : cinq ans. De 50 à 69 : dix ans. Moins : une couleur. Sans année : elle passe. Un jeton par carte.</p>
		<p>Si le modèle en direct ne répond pas, la table le dit et rejoue une partie enregistrée le {enregistrement.date} avec {enregistrement.modele}. {enregistrement.conditions}</p>
	</details>
</main>

<style>
	main {
		max-width: 66rem;
		margin: 0 auto;
		padding: 1.5rem clamp(1rem, 4vw, 2rem) 4rem;
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}
	.kicker {
		border-bottom: var(--rule);
		padding-bottom: 0.5rem;
		color: var(--ink-soft);
	}
	h1 {
		font-size: clamp(2.4rem, 7vw, 4rem);
		font-weight: 400;
	}
	.intro {
		font-style: italic;
		max-width: 44rem;
	}
	.status,
	.mises,
	.cote {
		display: flex;
		align-items: center;
		gap: 0.5rem 1.1rem;
		flex-wrap: wrap;
	}
	.status strong {
		font-size: 1rem;
		color: var(--vermilion);
	}
	.table {
		display: grid;
		gap: 1.4rem 2.4rem;
	}
	@media (min-width: 56rem) {
		.table {
			grid-template-columns: minmax(0, 1fr) minmax(0, 27rem);
			align-items: start;
		}
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	.carte {
		border: 2px solid var(--ink);
		padding: 1.3rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		align-items: flex-start;
	}
	.carte.ouverte {
		border-color: var(--vermilion);
	}
	.carte h2 {
		font-size: clamp(1.5rem, 4vw, 2rem);
	}
	.quand {
		font-style: italic;
		color: var(--ink-soft);
	}
	.annee {
		font-size: clamp(3rem, 12vw, 5rem);
		line-height: 1;
		display: flex;
		flex-direction: column;
	}
	.annee.futur {
		color: var(--vermilion);
	}
	.annee .mono {
		color: var(--ink-soft);
	}
	.deja {
		font-style: italic;
	}
	.comptes {
		list-style: none;
		margin: 0.4rem 0 0;
		padding: 0;
		align-self: stretch;
		border-top: var(--rule);
	}
	.comptes li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.35rem 0;
		border-bottom: 1px dotted var(--ink-soft);
	}
	.comptes .win .mono,
	.todo {
		color: var(--vermilion);
	}
	blockquote {
		margin: 0;
		font-size: 1.2rem;
		font-style: italic;
	}
	.ia {
		border-left: 3px solid var(--brass);
		padding-left: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.by {
		color: var(--ink-soft);
		text-transform: none;
	}
	.bilan {
		border-top: 3px solid var(--vermilion);
		padding-top: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		max-width: 44rem;
	}
	.bilan h2 {
		font-size: 2rem;
		font-weight: 400;
	}
	.moral {
		font-size: 1.3rem;
	}
	a.label-btn {
		text-decoration: none;
		display: inline-flex;
		align-items: center;
	}
	details {
		border-top: var(--rule);
		padding-top: 0.6rem;
		max-width: 44rem;
	}
	summary {
		font-family: var(--mono);
		font-size: 0.78rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
		min-height: 44px;
		display: flex;
		align-items: center;
	}
	summary::before {
		content: '+ ';
		white-space: pre;
	}
	details[open] summary::before {
		content: '− ';
	}
	details ul {
		margin: 0;
		padding-left: 1.1rem;
	}
	details > * + * {
		margin-top: 0.6rem;
	}
	.consigne {
		font-size: 0.95rem;
		border-left: 3px solid var(--brass);
		padding-left: 0.8rem;
	}
</style>
