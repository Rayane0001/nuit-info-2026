<script lang="ts">
	import { toMs, type EtatCabinet } from './cabinet-api.ts';

	let { etat }: { etat: EtatCabinet } = $props();

	const STATUT = { visible: 'visible', efface: 'effacé', mise: 'misé' } as const;
	const fmt = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium' });
	const journal = $derived([...etat.activite].reverse());
	const placed = $derived(etat.jetons.places.length);
</script>

<section class="block" aria-labelledby="visite-title">
	<h2 id="visite-title">La visite de votre IA, en direct</h2>

	<div class="jetons" aria-label="Jetons : {placed} placé{placed > 1 ? 's' : ''}, {etat.jetons.libres} libre{etat.jetons.libres > 1 ? 's' : ''}">
		<p class="mono">Jetons</p>
		<p aria-hidden="true">
			{#each etat.jetons.places as j (j.jeton)}<span class="dot"></span>{/each}{#each Array(etat.jetons.libres) as _, i (i)}<span class="dot empty"></span>{/each}
		</p>
		<p class="mono muted">{placed} placé{placed > 1 ? 's' : ''} · {etat.jetons.libres} libre{etat.jetons.libres > 1 ? 's' : ''}</p>
	</div>

	<h3>Les souvenirs, selon la même horloge que pour vous</h3>
	<ul class="souvenirs">
		{#each etat.souvenirs as s (s.id)}
			<li class={s.statut}>
				<span class="mono">{s.inv}</span>
				<span class="title">{s.title}</span>
				<span class="mono state">{STATUT[s.statut]}</span>
			</li>
		{/each}
	</ul>

	<h3>Journal des appels</h3>
	{#if journal.length}
		<ol class="journal">
			{#each journal as a, i (`${toMs(a.at)}:${a.outil}:${i}`)}
				<li>
					<span class="mono muted">{fmt.format(toMs(a.at))}</span>
					<span class="mono outil">{a.outil}</span>
					<span class="resume">{a.resume}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="empty">Aucun appel pour l'instant. Donnez le billet à votre IA : chaque outil qu'elle utilise s'inscrira ici.</p>
	{/if}
</section>

<style>
	.block { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.8rem; min-width: 0; }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); }
	h3 { font-size: 1.15rem; margin-top: 0.4rem; }
	.muted { color: var(--ink-soft); }
	.empty { font-style: italic; color: var(--ink-soft); }
	.jetons { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; align-items: center; font-size: 1.3rem; }
	.jetons .dot { margin-right: 0.3rem; }
	.jetons .mono { font-size: 0.72rem; }
	.souvenirs, .journal { list-style: none; padding: 0; margin: 0; }
	.souvenirs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr)); gap: 0.4rem; }
	.souvenirs li { border: 1px solid var(--brass); padding: 0.45rem 0.55rem; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.9rem; line-height: 1.2; }
	.souvenirs li.mise { background: var(--ink); color: var(--paper); border-color: var(--ink); }
	.souvenirs li.efface { color: var(--ink-soft); border-style: dashed; }
	.souvenirs li.efface .title { text-decoration: line-through; }
	.state { margin-top: auto; }
	.journal { border-top: var(--rule); }
	.journal li { display: grid; grid-template-columns: auto auto 1fr; gap: 0.2rem 0.8rem; align-items: baseline; padding: 0.45rem 0; border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); }
	.outil { color: var(--vermilion); text-transform: none; }
	.resume { overflow-wrap: anywhere; font-size: 0.92rem; }
	@media (max-width: 34rem) {
		.journal li { grid-template-columns: auto 1fr; }
		.resume { grid-column: 1 / -1; }
	}
</style>
