<script lang="ts">
	import { futureYears, memories, memoryById } from '#lib/collection.ts';
	import { formatShare } from '#lib/ledger.ts';
	import { frenchDate, ics, inauguration } from '#lib/ics.ts';
	import { PASTILLE_KEY } from '#lib/bluff.ts';
	import { rachete } from '#lib/casino/rachat.ts';
	import type { Visit } from '#lib/visit.svelte.ts';
	import { gain, rank, verdict } from '#lib/score.ts';
	import { shareText } from '#lib/inventory.ts';
	import { passport, STAMPS, type StampId } from '#lib/passport.svelte.ts';
	import { onMount } from 'svelte';
	import Plaques3D from './Plaques3D.svelte';

	let { visit, onrestart }: { visit: Visit; onrestart: () => void } = $props();
	let walled = $state(false);

	const saved = $derived(visit.saved.map(memoryById));
	const byYear = $derived(new Map(saved.map((m) => [m.year, m])));
	const left = $derived(20 - saved.length);
	const tapis = $derived(visit.tapis ? memoryById(visit.tapis) : null);
	const pastille = typeof localStorage !== 'undefined' && localStorage.getItem(PASTILLE_KEY) === '1';
	const rachat = typeof localStorage === 'undefined' ? null : rachete(localStorage);
	// The Salle des hasards heureux is the room one walks into; its card table stays one link away inside.
	const DOORS: [StampId, string][] = [['hasards', '/casino'], ['recolement', '/recolement'], ['boutique', '/boutique']];
	onMount(() => passport.stamp('couloir'));
	const r = $derived(rank(visit.results));
	let shared = $state('');

	/** The native share sheet on phones, the clipboard elsewhere; either way the visitor is told what happened. */
	async function share() {
		const text = `${shareText(visit.results)}\n${location.origin}`;
		const native = 'share' in navigator;
		try {
			if (native) await navigator.share({ text });
			else await navigator.clipboard.writeText(text);
			shared = native ? 'Partagé.' : 'Copié : collez-le où vous voulez.';
		} catch (e) {
			if ((e as Error).name !== 'AbortError') shared = `Partage impossible : ${(e as Error).message}`;
		}
	}
	const icsHref = $derived(`data:text/calendar;charset=utf-8,${encodeURIComponent(ics(saved.map((m) => m.title)))}`);
</script>

<section class="fin appear" id="fin" aria-labelledby="fin-title" tabindex="-1">
	<header>
		<p class="mono">Votre visite est terminée</p>
		<h2 id="fin-title">Il reste {left} Nuits à écrire.</h2>
		<p class="bet">Vingt Nuits de l'Info nous séparent de 2046. {saved.length ? `Vos jetons en ont gravé ${saved.length} : les autres restent à inventer.` : 'Elles restent toutes à inventer.'}</p>
	</header>

	<Plaques3D bind:active={walled} plaques={futureYears.map((year) => ({ year, title: byYear.get(year)?.title ?? null }))} />

	<!-- The 3D wall shows the same plaques; this list stays for screen readers. -->
	<div class:sr-only={walled}>
	<ol class="plaques" aria-label="Les 20 prochaines Nuits de l'Info, 2027 — 2046">
		{#each futureYears as y, i (y)}
			{@const m = byYear.get(y)}
			<li class="appear" class:engraved={m} style:--d="{300 + i * 45}ms">
				<span class="mono">{y}</span>
				{#if m}<span class="t">{m.title}</span>{:else}<span class="sr-only">plaque vierge</span>{/if}
			</li>
		{/each}
	</ol>
	</div>

	<div class="cols">
		<article class="billet appear" style:--d="1.2s" aria-label="Votre billet">
			<p class="mono head">Billet · {visit.ticket ? `n° ${visit.ticket.slice(0, 8)}` : 'non enregistré'}</p>
			<div class="verdict">
				<p class="sceau">{r.title}</p>
				<p>{r.why}</p>
				<p class="mono grille" aria-label="Inventaire : {visit.results.filter(Boolean).length} objets sur {visit.results.length} à leur date">{shareText(visit.results).split('\n')[1]}</p>
				<button class="label-btn" onclick={share}>Partager mon inventaire</button>
				{#if shared}<p class="mono" role="status">{shared}</p>{/if}
				{#if visit.tally}
					{@const v = verdict(visit.jetons, visit.tally)}
					{@const g = gain(visit.jetons, visit.tally)}
					<p><span class="mono">Votre façon de miser · {v.title}</span> — {v.why}</p>
					{#if visit.placed && g !== null}<p>Si ces futurs arrivent, vos 3 jetons en vaudront <strong>{g.toFixed(1).replace('.', ',')}</strong> : moins un souvenir est choisi par les autres visiteurs, plus il rapporte.</p>{/if}
				{/if}
			</div>
			{#if saved.length}
				<ul>
					{#each saved as m (m.id)}
						<li>
							<p><span class="mono">{visit.jetons[m.id]} × <span class="dot"></span></span> {m.title}, {m.year}</p>
							<p class="deja">Déjà en cours en 2026 : {m.dejaEnCours.text}
								{#if m.dejaEnCours.source.startsWith('https://')}<a class="mono" href={m.dejaEnCours.source} target="_blank" rel="noopener">source ↗</a>{/if}
							</p>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="none">Vous n'avez posé aucun jeton : les vingt plaques restent vierges.</p>
			{/if}
			{#if tapis}
				<div class="dossier">
					<p class="mono">Vos trois jetons sur le même souvenir : voici son dossier · {tapis.inv}</p>
					<p>{tapis.dossier}</p>
				</div>
			{/if}
			{#if pastille}<p class="mono"><span class="dot"></span> Pastille d'honneur · Salle des hasards heureux</p>{/if}
			{#if rachat}<p><span class="mono">Souvenir racheté aux tables · {rachat.inv}</span> {rachat.title}, {rachat.year}</p>{/if}
			<p class="inaug">Rendez-vous à l'inauguration : {frenchDate(inauguration())}, 40ᵉ Nuit de l'Info</p>
			<a class="label-btn" href={icsHref} download="inauguration-2046.ics">Ajouter au calendrier</a>
		</article>

		<div class="registre appear" style:--d="1.5s" aria-live="polite">
			<h3>Ce qu'ont choisi tous les visiteurs, humains ou IA</h3>
			{#if visit.tally}
				{@const t = visit.tally}
				<p class="mono total">{t.total} jeton{t.total > 1 ? 's' : ''} posé{t.total > 1 ? 's' : ''} par tous les visiteurs{t.established ? ' · cotes au pari mutuel' : ''}</p>
				<ul>
					{#each memories as m (m.id)}
						{@const l = t.lines[m.id]}
						<li>
							<p class="row"><span>{m.title}</span><span class="mono">{l.count} · {formatShare(l.share)}</span></p>
							<span class="bar" style="--w: {l.share * 100}%"></span>
							<p class="mono sub">{l.cote === null ? '' : `cote × ${l.cote.toFixed(1).replace('.', ',')}`}{#if l.ia}{` · dont ${l.ia} par une IA`}{/if}</p>
						</li>
					{/each}
				</ul>
				<a href="/recolement">Vérifier ces chiffres dans la salle d'enquête →</a>
			{:else if visit.ledgerError}
				<p class="err">Le serveur n'a pas répondu ({visit.ledgerError}). Votre visite est complète, mais vos jetons n'ont pas été comptés avec ceux des autres.</p>
			{:else}
				<p class="mono">Chargement des jetons des autres visiteurs…</p>
			{/if}
		</div>
	</div>

	<nav class="doors" aria-label="Passeport du musée : portes latérales">
		<p class="mono">Passeport · {passport.stamps.length} / {Object.keys(STAMPS).length} tampons</p>
		<p>Trois autres salles vous attendent : chacune tamponne votre passeport.</p>
		{#each DOORS as [id, href] (id)}
			{@const done = passport.stamps.includes(id)}
			<a {href} class:done>{STAMPS[id]}{#if done}<span class="mono"> · tamponné</span>{/if}</a>
		{/each}
		<a href="/cabinet">Cabinet du Conservateur</a>
	</nav>
	{#if passport.complete}
		<p class="honneur"><span class="mono">20ᵉ Nuit de l'Info · 3 décembre 2026</span> Visiteur d'honneur : vous avez parcouru tout le musée.</p>
	{/if}

	<button class="label-btn again" onclick={onrestart}>Rejouer une visite</button>
</section>

<style>
	.fin {
		padding: 3rem clamp(1rem, 4vw, 3rem) 4rem;
		border-top: 3px solid var(--vermilion);
	}
	.fin:focus {
		outline: none;
	}
	h2 {
		font-size: clamp(2.2rem, 6vw, 4rem);
		font-weight: 400;
		margin: 0.3rem 0;
	}
	.bet {
		font-style: italic;
	}
	.plaques {
		list-style: none;
		padding: 0;
		margin: 2rem 0;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 0.4rem;
	}
	@media (min-width: 900px) {
		.plaques {
			grid-template-columns: repeat(10, 1fr);
		}
	}
	.plaques li {
		border: 1px solid var(--brass);
		min-height: 4.6rem;
		padding: 0.4rem 0.5rem;
		font-size: 0.8rem;
		line-height: 1.2;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	/* A saved memory is engraved: the ink floods its plaque after the others have appeared. */
	.plaques li.engraved {
		animation: appear 0.55s var(--d) both, engrave 0.6s calc(var(--d) + 0.9s) both;
	}
	@keyframes engrave {
		from {
			background: transparent;
			color: var(--ink);
		}
	}
	.plaques li.engraved {
		border: 2px solid var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: 2rem;
		align-items: start;
	}
	.billet {
		border: 1px dashed var(--ink);
		padding: 1.2rem;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	.billet ul,
	.registre ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	.head {
		border-bottom: 1px dashed var(--ink);
		padding-bottom: 0.5rem;
	}
	.deja {
		font-size: 0.88rem;
		color: var(--ink-soft);
		margin-top: 0.2rem;
	}
	.dossier {
		border-left: 3px solid var(--vermilion);
		padding-left: 0.8rem;
	}
	.inaug {
		font-style: italic;
	}
	.billet .label-btn {
		align-self: flex-start;
		text-decoration: none;
		display: inline-flex;
		align-items: center;
	}
	h3 {
		font-size: 1.3rem;
		margin-bottom: 0.6rem;
	}
	.total,
	.sub {
		color: var(--ink-soft);
	}
	.total {
		margin-bottom: 0.8rem;
	}
	.row .mono {
		white-space: nowrap;
	}
	.row {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: 0.95rem;
	}
	.bar {
		display: block;
		height: 3px;
		background: color-mix(in srgb, var(--brass) 35%, transparent);
		margin: 0.25rem 0;
	}
	.bar::after {
		content: '';
		display: block;
		height: 100%;
		width: var(--w);
		background: var(--vermilion);
	}
	.registre > a {
		display: inline-block;
		margin-top: 1rem;
	}
	.err {
		color: var(--vermilion);
	}
	.doors {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 2rem;
		margin: 3rem 0 2rem;
		padding-top: 1rem;
		border-top: var(--rule);
		font-size: 1.15rem;
	}
	.doors > p {
		flex-basis: 100%;
		color: var(--ink-soft);
	}
	.doors a::before {
		content: '→ ';
		color: var(--vermilion);
	}
	.doors a.done::before {
		content: '✓ ';
	}
	.verdict {
		border-top: 1px dashed var(--ink);
		border-bottom: 1px dashed var(--ink);
		padding: 0.8rem 0;
		display: grid;
		gap: 0.3rem;
	}
	.grille {
		font-size: 1.4rem;
		letter-spacing: 0.2em;
	}
	.verdict .label-btn {
		justify-self: start;
	}
	/* The title is stamped on the ticket like a customs seal. */
	.sceau {
		justify-self: start;
		font-size: clamp(1.6rem, 4vw, 2.2rem);
		color: var(--vermilion);
		border: 3px double var(--vermilion);
		padding: 0.1rem 0.8rem;
		transform: rotate(-4deg);
		animation: seal 0.6s 0.3s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	@keyframes seal {
		from {
			transform: scale(2.4) rotate(-12deg);
			opacity: 0;
		}
	}
	.honneur {
		border: 2px solid var(--brass);
		outline: 1px solid var(--brass);
		outline-offset: 4px;
		padding: 1rem 1.2rem;
		max-width: 34rem;
		font-size: 1.2rem;
		display: grid;
		gap: 0.3rem;
	}
	.honneur .mono {
		color: var(--ink-soft);
	}
	@media (prefers-reduced-motion: reduce) {
		.sceau {
			animation: none;
		}
	}
</style>
