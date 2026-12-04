<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '#lib/api.ts';
	import { memoryById, memoryIds } from '#lib/collection.ts';
	import { countsOf, firstBroken, formatShare, tally, type JournalEntry, type Mise } from '#lib/ledger.ts';
	import { passport } from '#lib/passport.svelte.ts';
	import {
		DECISION_LABELS,
		MOTIFS,
		MOTIF_LABELS,
		countAVerifier,
		replayDoubleCount,
		shortMiseRef,
		suspects,
		type Motif,
		type ReplayResult,
		type StoredJournalEntry
	} from '#lib/recolement.ts';

	const SOURCE_LIMIT = 10;
	const fmtDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium' });
	const formatTimer = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let mises = $state<Mise[]>([]);
	let journal = $state<StoredJournalEntry[]>([]);

	let replay = $state<ReplayResult | null>(null);
	let replayCount = $state(0);
	let suspectRows = $state<Mise[]>([]);
	let wrongIndices = $state<number[]>([]);
	let solved = $state(false);
	let startedAt = $state(0);
	let elapsedSec = $state(0);
	let motif = $state<Motif>(MOTIFS[0]);
	let submitting = $state(false);
	let submitError = $state<string | null>(null);
	let recordedDecision = $state<JournalEntry['decision'] | null>(null);
	let broken = $state<number | null>(null);

	const rawTally = $derived(tally(countsOf(mises), memoryIds));
	const leader = $derived(rawTally.leading ? memoryById(rawTally.leading) : null);
	const leaderLine = $derived(rawTally.leading ? rawTally.lines[rawTally.leading] : null);
	const toVerify = $derived(countAVerifier(journal));
	const latestMises = $derived(mises.slice(-SOURCE_LIMIT).reverse());
	const showHint = $derived(replay !== null && !solved && wrongIndices.length >= 2);
	const isCopy = (m: Mise) => replay !== null && `${m.ticket}:${m.jeton}` === replay.miseRef;

	function suspectLabel(m: Mise, i: number, wrong: boolean, found: boolean): string {
		const base = `Ligne ${i + 1} : billet ${m.ticket.slice(0, 8)}, jeton ${m.jeton}, ${memoryById(m.memory).title}, ${m.source === 'ia' ? 'IA' : 'Humain'}`;
		if (wrong) return `${base} — fausse piste`;
		if (found) return `${base} — doublon`;
		return base;
	}

	onMount(async () => {
		try {
			const data = await api<{ mises: Mise[]; journal: StoredJournalEntry[] }>('/api/registre');
			mises = data.mises;
			journal = data.journal;
		} catch (e) {
			loadError = (e as Error).message;
		} finally {
			loading = false;
		}
	});

	$effect(() => {
		const snap = journal;
		let cancelled = false;
		firstBroken(snap).then((idx) => {
			if (!cancelled) broken = idx;
		});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		if (!replay || solved) return;
		const start = startedAt;
		const id = setInterval(() => {
			elapsedSec = Math.floor((Date.now() - start) / 1000);
		}, 250);
		return () => clearInterval(id);
	});

	function runReplay() {
		const next = replayDoubleCount(mises, memoryIds);
		if (!next) return;
		replay = next;
		replayCount++;
		suspectRows = suspects(mises, next.miseRef);
		wrongIndices = [];
		solved = false;
		startedAt = Date.now();
		elapsedSec = 0;
		submitError = null;
		recordedDecision = null;
	}

	function inspectRow(i: number, copy: boolean) {
		if (!replay || solved || wrongIndices.includes(i)) return;
		if (copy) {
			elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
			solved = true;
			return;
		}
		wrongIndices = [...wrongIndices, i];
	}

	async function recordDecision(decision: JournalEntry['decision']) {
		if (!replay || !solved || submitting) return;
		submitting = true;
		submitError = null;
		recordedDecision = null;
		try {
			journal = await api<StoredJournalEntry[]>('/api/registre', 'POST', { mise_ref: replay.miseRef, decision, motif });
			recordedDecision = decision;
			passport.stamp('recolement');
		} catch (e) {
			submitError = (e as Error).message;
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>Récolement — Inventaire avant oubli</title>
</svelte:head>

<main class="recolement">
	<nav class="top" aria-label="Navigation musée">
		<a class="label-btn" href="/">← Retour au musée</a>
		<span class="mono muted">Récolement · la salle d'enquête</span>
	</nav>
	<header class="hero">
		<h1>D'où vient ce chiffre ?</h1>
		<p class="lead">Le musée affiche un pourcentage. Une mise a été comptée deux fois : retrouvez-la, puis décidez quoi en faire.</p>
		<ol class="mono steps">
			<li class:on={!replay}>1 · Le chiffre</li>
			<li class:on={replay && !solved}>2 · L'enquête</li>
			<li class:on={solved}>3 · Votre décision</li>
		</ol>
	</header>

	{#if loadError}
		<p class="alert" role="alert">Registre injoignable : {loadError}</p>
	{/if}

	<section class="block result" aria-labelledby="res-title" aria-live="polite">
		<p class="mono step">Étape 1 · le chiffre affiché par le musée</p>
		<h2 id="res-title" class="sr-only">Le résultat audité</h2>
		{#if loading}
			<p class="mono">Lecture du registre…</p>
		{:else if leader && leaderLine}
			<p class="big-figure">{formatShare(leaderLine.share)}</p>
			<p class="leader-title">des jetons misés par les visiteurs vont au souvenir « {leader.title} » <span class="mono muted">({leader.inv})</span></p>
			<p class="mono muted">{leaderLine.count} jeton{leaderLine.count > 1 ? 's' : ''} sur les {rawTally.total} posés dans le couloir 2046</p>
		{:else}
			<p class="empty">Personne n'a encore misé : aucun chiffre à vérifier pour l'instant.</p>
		{/if}
	</section>

	<section class="block" aria-labelledby="regle-title">
		<h2 id="regle-title">Comment il est calculé</h2>
		{#if leader && leaderLine}
			<p class="prose">
				jetons posés sur ce souvenir ÷ jetons posés en tout = <span class="mono">{leaderLine.count} ÷ {rawTally.total} = {formatShare(leaderLine.share)}</span>
			</p>
		{:else}
			<p class="prose">jetons posés sur ce souvenir ÷ jetons posés en tout.</p>
		{/if}
	</section>

	<details class="block">
		<summary><h2 id="sources-title">Voir les jetons, un par un</h2></summary>
		<p class="prose">Chaque ligne est un jeton posé par un visiteur. {mises.length > SOURCE_LIMIT ? `Voici les ${latestMises.length} derniers sur ${mises.length}.` : ''}</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="table-wrap" tabindex="0" role="region" aria-label="Données sources des mises enregistrées">
			<table>
				<caption class="sr-only">Les derniers jetons posés ({latestMises.length} sur {mises.length})</caption>
				<thead>
					<tr>
						<th scope="col">Billet du visiteur</th>
						<th scope="col">Jeton n°</th>
						<th scope="col">Souvenir choisi</th>
						<th scope="col">Posé par</th>
					</tr>
				</thead>
				<tbody>
					{#if latestMises.length}
						{#each latestMises as m, i (`${m.ticket}:${m.jeton}:${i}`)}
							<tr>
								<td class="mono">{m.ticket.slice(0, 8)}</td>
								<td class="mono">{m.jeton}</td>
								<td>{memoryById(m.memory).title}</td>
								<td class="mono">{m.source === 'ia' ? 'IA' : 'Humain'}</td>
							</tr>
						{/each}
					{:else}
						<tr><td colspan="4" class="muted">Aucun jeton posé pour l'instant.</td></tr>
					{/if}
				</tbody>
			</table>
		</div>
	</details>

	<section class="block" aria-labelledby="rejouer-title">
		<p class="mono step">Étape 2 · l'enquête</p>
		<h2 id="rejouer-title">Trouvez la mise comptée deux fois</h2>
		<p class="prose">Chaque visiteur a trois jetons, numérotés 1, 2 et 3 : le même billet ne peut pas poser deux fois le même jeton. Nous en glissons un en double dans une copie des données (les vraies ne sont jamais touchées). Cliquez la ligne en trop.</p>
		<button type="button" class="label-btn accent" disabled={!leader} onclick={runReplay}>{replay ? "Rejouer l'enquête" : "Lancer l'enquête"}</button>
		{#if !loading && !leader}
			<p class="mono muted">L'enquête s'ouvrira dès qu'un visiteur aura posé un jeton.</p>
		{/if}

		{#if replay}
			<div class="enquete" class:solved>
				<div class="enquete-head">
					<p class="enquete-prompt">Un jeton a été compté deux fois. Lequel ?</p>
					<p class="mono timer" aria-label="Temps écoulé">{formatTimer(elapsedSec)}</p>
				</div>
				{#if showHint}
					<p class="mono alert" aria-live="polite">Indice : cherchez deux lignes avec le même billet et le même jeton</p>
				{/if}
				<ul class="suspect-list" aria-label="Lignes suspectes de la copie du registre">
					{#each suspectRows as m, i (`${replayCount}:${i}`)}
						{@const copy = isCopy(m)}
						{@const wrong = wrongIndices.includes(i)}
						{@const hinted = showHint && !wrong && m.ticket === replay.mise.ticket}
						<li>
							<button
								type="button"
								class="suspect-btn"
								class:wrong
								class:hint={hinted}
								class:circled={solved && copy}
								disabled={wrong}
								aria-label={suspectLabel(m, i, wrong, solved && copy)}
								onclick={() => inspectRow(i, copy)}
							>
								<span class="mono suspect-meta">
									Ligne {i + 1} : billet {m.ticket.slice(0, 8)} · jeton {m.jeton} · {m.source === 'ia' ? 'IA' : 'Humain'}
								</span>
								<span class="suspect-title">{memoryById(m.memory).title}</span>
								{#if wrong}
									<span class="mono suspect-flag">fausse piste</span>
								{:else if solved && copy}
									<span class="mono suspect-flag">doublon</span>
								{/if}
							</button>
						</li>
					{/each}
				</ul>
				<p class="solved-msg" class:sr-only={!solved} aria-live="polite">
					{#if solved}
						Doublon trouvé en {elapsedSec} s, {wrongIndices.length} fausse{wrongIndices.length > 1 ? 's' : ''} piste{wrongIndices.length > 1 ? 's' : ''}.
					{/if}
				</p>
			</div>

			{#if solved}
				<div class="replay-box appear" aria-live="polite">
					<p class="prose">Avec ce doublon, le total passe de {replay.avant.total} à {replay.double.total} jetons et le pourcentage est faussé. Une fois le doublon retiré, il revient à {replay.corrige.total} :</p>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div class="table-wrap" tabindex="0" role="region" aria-label="Comparaison avant et après correction du double comptage">
						<table>
							<caption class="sr-only">Ce que le doublon change, et ce que la correction rétablit</caption>
							<thead>
								<tr>
									<th scope="col">Souvenir</th>
									<th scope="col">Avant</th>
									<th scope="col">Avec le doublon</th>
									<th scope="col">Après correction</th>
								</tr>
							</thead>
							<tbody>
								{#each replay.moved as row (row.memory)}
									<tr>
										<th scope="row">{memoryById(row.memory).title}</th>
										<td class="mono">{row.avant.count} · {formatShare(row.avant.share)}</td>
										<td class="mono">{row.double.count} · {formatShare(row.double.share)}</td>
										<td class="mono">{row.corrige.count} · {formatShare(row.corrige.share)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			{/if}
		{/if}
	</section>

	<section class="block" aria-labelledby="decision-title">
		<p class="mono step">Étape 3 · votre décision</p>
		<h2 id="decision-title">Corriger, ou laisser à vérifier ?</h2>
		{#if replay && solved}
			<fieldset class="decision-box appear" disabled={submitting}>
				<legend class="mono">Que faire de ce doublon ?</legend>
				<div class="field">
					<label for="motif-select">D'où vient-il, selon vous ?</label>
					<select id="motif-select" bind:value={motif}>
						{#each MOTIFS as m (m)}<option value={m}>{MOTIF_LABELS[m]}</option>{/each}
					</select>
				</div>
				<div class="actions">
					<button type="button" class="label-btn accent" onclick={() => recordDecision('acceptee')}>Retirer le doublon</button>
					<button type="button" class="label-btn" onclick={() => recordDecision('a_verifier')}>Je ne suis pas sûr : à revérifier</button>
				</div>
			</fieldset>
		{:else if replay}
			<p class="mono muted">Trouvez d'abord la mise comptée deux fois.</p>
		{:else}
			<p class="mono muted">Lancez d'abord l'enquête, à l'étape 2.</p>
		{/if}

		{#if submitError}<p class="alert" role="alert">{submitError}</p>{/if}
		{#if recordedDecision}
			<p class="mono recorded" role="status">Décision notée au journal ci-dessous : {DECISION_LABELS[recordedDecision]} ({MOTIF_LABELS[motif]}).</p>
		{/if}
	</section>

	<section class="block" aria-labelledby="journal-title">
		<h2 id="journal-title">Journal des décisions</h2>
		<p class="prose">Rien ne s'efface ici. Chaque décision s'ajoute à la suite et porte un sceau calculé à partir de la précédente : si quelqu'un en modifie une après coup, le sceau ne correspond plus et le journal le signale.{#if toVerify} {toVerify} décision{toVerify > 1 ? 's' : ''} « à revérifier » attend{toVerify > 1 ? 'ent' : ''} encore.{/if}</p>
		<p class="mono integrity" class:broken={broken !== null && broken >= 0} aria-live="polite">
			{#if broken === null}
				Vérification des sceaux…
			{:else if broken === -1}
				Journal intact : {journal.length} décision{journal.length > 1 ? 's' : ''}, aucune modifiée après coup
			{:else}
				Journal altéré : la décision n° {broken + 1} a été modifiée après coup
			{/if}
		</p>

		{#if journal.length}
			<ol class="journal-list">
				{#each journal as entry, i (entry.id)}
					<li class:flagged={entry.decision === 'a_verifier'}>
						<p class="journal-row">
							<span class="mono">#{i + 1} · {fmtDate.format(entry.created_at)}</span>
							<span class="mono">jeton {shortMiseRef(entry.mise_ref)}</span>
							<strong>{DECISION_LABELS[entry.decision]}</strong>
						</p>
						<p class="journal-row sub">
							<span>Cause : {MOTIF_LABELS[entry.motif as Motif]}</span>
							<span class="mono">sceau {entry.hash.slice(0, 10)}</span>
						</p>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="mono muted">Aucune décision pour l'instant : la vôtre sera la première.</p>
		{/if}
	</section>

	<nav class="back" aria-label="Navigation musée">
		<a href="/">← Retour au musée</a>
	</nav>
</main>

<style>
	.recolement { max-width: 58rem; margin: 0 auto; padding: 0 clamp(1rem, 4vw, 3rem) 4rem; display: flex; flex-direction: column; gap: 2.5rem; }
	/* Always in view: the way back to the museum is never below the fold. */
	.top { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.6rem 0; background: var(--paper); border-bottom: var(--rule); }
	.hero { border-bottom: 3px solid var(--ink); padding-bottom: 1.4rem; }
	.steps { list-style: none; display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 1rem 0 0; padding: 0; }
	.steps li { border: var(--rule); padding: 0.3rem 0.65rem; color: var(--ink-soft); }
	.steps li.on { background: var(--ink); color: var(--paper); }
	.step { color: var(--vermilion); }
	summary { cursor: pointer; }
	summary h2 { display: inline; }
	.muted { color: var(--ink-soft); }
	h1 { font-size: clamp(2.2rem, 6vw, 3.8rem); font-weight: 400; margin: 0.35rem 0 0.6rem; }
	.lead, .empty { font-style: italic; max-width: var(--measure); }
	.block { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.75rem; align-items: flex-start; }
	.block > * { max-width: 100%; }
	.result { border-top: 3px solid var(--vermilion); }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); font-weight: 500; }
	.big-figure { font-size: clamp(3rem, 9vw, 5.2rem); line-height: 1; color: var(--vermilion); }
	.leader-title { font-size: 1.35rem; }
	.prose { max-width: 44rem; }
	.table-wrap { width: 100%; overflow-x: auto; border-block: var(--rule); }
	table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
	caption { text-align: left; padding: 0.45rem 0.25rem; font-style: italic; color: var(--ink-soft); }
	th, td { text-align: left; padding: 0.5rem 0.7rem; border-top: 1px solid color-mix(in srgb, var(--brass) 50%, transparent); vertical-align: top; }
	thead th {
		font-family: var(--mono);
		font-size: 0.72rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		border-block: var(--rule);
		white-space: nowrap;
	}
	tbody th { font-weight: 500; }
	.enquete { width: 100%; margin-top: 0.4rem; display: flex; flex-direction: column; gap: 0.65rem; }
	.enquete-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0.4rem 1rem; }
	.enquete-prompt { font-style: italic; }
	.timer { padding: 0.25rem 0.55rem; border: var(--rule); font-variant-numeric: tabular-nums; }
	.suspect-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.4rem; }
	.suspect-btn {
		appearance: none;
		width: 100%;
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		background: var(--paper);
		color: var(--ink);
		border: var(--rule);
		border-radius: 0;
		font: inherit;
		text-align: left;
		cursor: pointer;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.75rem;
	}
	.suspect-meta { width: 100%; color: var(--ink-soft); }
	.suspect-flag { margin-left: auto; color: var(--vermilion); }
	.enquete:not(.solved) .suspect-btn:hover:not(:disabled) { background: var(--ink); color: var(--paper); }
	.enquete:not(.solved) .suspect-btn:hover:not(:disabled) .suspect-meta { color: var(--paper); }
	.enquete.solved .suspect-btn { cursor: default; }
	.suspect-btn.wrong { opacity: 0.55; cursor: not-allowed; border-style: dashed; }
	.suspect-btn.wrong .suspect-meta, .suspect-btn.wrong .suspect-title { text-decoration: line-through; }
	.suspect-btn.wrong .suspect-flag { color: var(--ink-soft); }
	.suspect-btn.hint { border-color: var(--vermilion); border-left-width: 4px; background: color-mix(in srgb, var(--vermilion) 8%, var(--paper)); }
	.suspect-btn.circled { border: 4px double var(--vermilion); background: color-mix(in srgb, var(--vermilion) 7%, var(--paper)); }
	.solved-msg { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; font-weight: 500; }
	.replay-box { width: 100%; margin-top: 0.4rem; display: flex; flex-direction: column; gap: 0.6rem; }
	.decision-box { width: 100%; min-width: 0; margin: 0; padding: 1.1rem; border: var(--rule); display: flex; flex-direction: column; gap: 1rem; }
	.decision-box legend { padding: 0 0.4rem; max-width: 100%; }
	.field { display: flex; flex-direction: column; gap: 0.35rem; max-width: 28rem; }
	select {
		background: var(--paper);
		color: var(--ink);
		border: var(--rule);
		border-radius: 0;
		padding: 0.5em 0.75em;
		font: inherit;
		min-height: 44px;
		width: 100%;
	}
	.actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
	.alert { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; color: var(--vermilion); }
	.recorded { border-left: 3px solid var(--ink); padding-left: 0.75rem; }
	.integrity { padding: 0.4rem 0.7rem; border: var(--rule); }
	.integrity.broken { border-color: var(--vermilion); color: var(--vermilion); }
	.journal-list { list-style: none; padding: 0; margin: 0; width: 100%; border-top: var(--rule); }
	.journal-list li {
		padding: 0.65rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.journal-list li.flagged { border-left: 3px solid var(--vermilion); padding-left: 0.65rem; }
	.journal-row { display: flex; flex-wrap: wrap; gap: 0.35rem 1rem; align-items: baseline; }
	.journal-row.sub { font-size: 0.9rem; color: var(--ink-soft); }
	.back { border-top: var(--rule); padding-top: 1.2rem; font-size: 1.1rem; }
</style>
