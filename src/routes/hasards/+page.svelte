<script lang="ts">
	import { api } from '#lib/api.ts';
	import { bluff } from '#lib/collection.ts';
	import { passport } from '#lib/passport.svelte.ts';
	import { PASTILLE_KEY, bluffRate, deal, wins, type Call, type Round } from '#lib/bluff.ts';

	const ROUNDS = 3;

	let rounds = $state<Round[]>([]);
	let jetons = $state(3);
	let card = $state(deal(bluff, []));
	type Patter = { line: string; by: 'ia' | 'secours'; reason?: string };
	let patter = $state<Patter | null>(null);
	let stake = $state(1);
	let last = $state<Round | null>(null);
	let failure = $state<string | null>(null);

	const over = $derived(rounds.length === ROUNDS || jetons === 0);
	const bluffs = $derived(rounds.filter((r) => !r.card.accident).length);
	const believed = $derived(rounds.filter((r) => r.call === 'crois').length);
	const won = $derived(over && jetons > 3);

	$effect(() => {
		const id = card.id;
		patter = null;
		failure = null;
		api<Patter>(`/api/bluff?carte=${id}`)
			.then((p) => card.id === id && (patter = p))
			.catch((e) => (failure = e.message));
	});

	$effect(() => {
		if (won) localStorage.setItem(PASTILLE_KEY, '1');
		if (over) passport.stamp('hasards');
	});

	function play(call: Call) {
		const r = { card, call, stake, won: wins(card, call) };
		jetons += r.won ? stake : -stake;
		rounds = [...rounds, r];
		last = r;
	}

	function next() {
		last = null;
		stake = Math.min(stake, jetons);
		card = deal(bluff, rounds);
	}

	function again() {
		rounds = [];
		jetons = 3;
		last = null;
		stake = 1;
		card = deal(bluff, []);
	}
</script>

<svelte:head><title>Salle des hasards heureux — Inventaire avant oubli</title></svelte:head>

<main>
	<p class="mono kicker"><a href="/">← Retour au couloir</a> · Collection insolite · Salle des hasards heureux</p>
	<h1>Hasard ou bluff ?</h1>
	<p class="intro">L'IA obscure qui vous a projeté en 2046 tient la table. Elle tire une découverte réelle, 2006 — 2026, et jure qu'elle est née d'un accident. Parfois, elle dit vrai.</p>
	<p><a href="/casino">Entrer dans la salle en 3D →</a> · <a href="/hasards/dates">Seconde table : « Faites vos dates », la roulette du musée →</a></p>

	<p class="mono status" aria-live="polite">
		Main {Math.min(rounds.length + (last ? 0 : 1), ROUNDS)} / {ROUNDS} · Vos jetons
		{#each { length: Math.max(jetons, 0) }, i (i)}<span class="dot"></span>{/each}
	</p>

	{#if !over || last}
		{@const shown = last?.card ?? card}
		<article class="carte" class:flipped={last} aria-live="polite">
			<p class="mono">{shown.year} · {last ? (shown.accident ? 'Accident véritable' : 'Bluff') : 'Carte tirée'}</p>
			<h2>{shown.title}</h2>
			{#if last}
				<p class="truth">{shown.truth}</p>
				{#if shown.source.startsWith('https://')}<a class="mono" href={shown.source} target="_blank" rel="noopener">Source ↗</a>{:else}<p class="mono todo">Source en cours de vérification</p>{/if}
				<p class="outcome" class:win={last.won}>{last.won ? `Gagné : +${last.stake}` : `Perdu : −${last.stake}`} jeton{last.stake > 1 ? 's' : ''}.</p>
			{:else if patter}
				<blockquote>« {patter.line} »</blockquote>
				<p class="mono by">{patter.by === 'ia' ? "— dit l'IA (réplique générée, aucun fait ajouté)" : `— réplique de secours : IA indisponible (${patter.reason})`}</p>
			{:else if failure}
				<p class="todo" role="alert">La table est fermée : {failure}</p>
			{:else}
				<p class="mono">L'IA bat les cartes…</p>
			{/if}
		</article>

		{#if last}
			{#if !over}<button class="label-btn" onclick={next}>Carte suivante</button>{/if}
		{:else}
			<fieldset class="mise">
				<legend class="mono">Votre mise</legend>
				{#each [1, 2, 3] as n (n)}
					<label class:off={n > jetons}><input type="radio" name="stake" value={n} bind:group={stake} disabled={n > jetons} /> {n} jeton{n > 1 ? 's' : ''}</label>
				{/each}
			</fieldset>
			<div class="calls">
				<button class="label-btn accent" onclick={() => play('crois')}>Je te crois</button>
				<button class="label-btn" onclick={() => play('bluff')}>Tu bluffes</button>
			</div>
		{/if}
	{/if}

	{#if over}
		<section class="bilan" aria-labelledby="bilan-title">
			<h2 id="bilan-title">Rien ne va plus.</h2>
			<p>J'ai bluffé {bluffs} fois sur {rounds.length}. Vous m'avez cru {believed} fois. Ma cote de bluff contre vous, pour la prochaine main : <strong>{Math.round(bluffRate(rounds) * 100)} %</strong>.</p>
			<p class="mono rule">Règle de l'IA : plus vous la croyez, plus elle bluffe — (fois crue + 1) ÷ (mains + 2).</p>
			{#if won}
				<p class="prize"><span class="dot"></span> Vous repartez avec {jetons} jetons et une pastille d'honneur : elle est épinglée à votre billet, dans le couloir.</p>
			{:else}
				<p>Vous repartez avec {jetons} jeton{jetons > 1 ? 's' : ''}. La pastille d'honneur se gagne en quittant la table avec plus de trois jetons.</p>
			{/if}
			<button class="label-btn" onclick={again}>Rejouer</button>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 44rem;
		margin: 0 auto;
		padding: 1.5rem clamp(1rem, 4vw, 2rem) 4rem;
		display: flex;
		flex-direction: column;
		gap: 1.2rem;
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
	}
	.status {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.carte {
		border: 2px solid var(--ink);
		padding: 1.4rem;
		min-height: 14rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.carte.flipped {
		border-color: var(--vermilion);
	}
	.carte h2 {
		font-size: 1.6rem;
	}
	blockquote {
		margin: 0.4rem 0 0;
		font-size: 1.25rem;
		font-style: italic;
	}
	.by {
		color: var(--ink-soft);
		text-transform: none;
	}
	.outcome {
		font-size: 1.2rem;
	}
	.outcome.win,
	.todo {
		color: var(--vermilion);
	}
	.mise {
		border: none;
		padding: 0;
		margin: 0;
		display: flex;
		gap: 1.2rem;
		flex-wrap: wrap;
	}
	.mise label {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 44px;
	}
	.mise .off {
		opacity: 0.45;
	}
	input[type='radio'] {
		accent-color: var(--vermilion);
		width: 1.1rem;
		height: 1.1rem;
	}
	.calls {
		display: flex;
		gap: 0.8rem;
		flex-wrap: wrap;
	}
	.bilan {
		border-top: 3px solid var(--vermilion);
		padding-top: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		align-items: flex-start;
	}
	.bilan h2 {
		font-size: 2rem;
		font-weight: 400;
	}
	.rule {
		color: var(--ink-soft);
		text-transform: none;
	}
	.prize {
		font-size: 1.15rem;
	}
</style>
