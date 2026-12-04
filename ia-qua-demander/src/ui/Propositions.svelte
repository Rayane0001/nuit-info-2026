<script lang="ts">
	import { tick } from 'svelte';
	import { toMs, type Decision, type Proposition, type StatutProposition } from './cabinet-api.ts';

	let {
		propositions,
		skew,
		ondecide
	}: { propositions: Proposition[]; skew: number; ondecide: (p: Proposition, d: Decision) => Promise<string | null> } = $props();

	const STATUT: Record<StatutProposition, string> = {
		en_attente: 'En attente de votre décision',
		approuvee: 'Approuvée · mise au registre',
		refusee: 'Refusée',
		expiree: 'Expirée sans décision',
		caduque: 'Caduque'
	};

	const pending = $derived(propositions.filter((p) => p.statut === 'en_attente').sort((a, b) => a.jeton - b.jeton));
	const decided = $derived(propositions.filter((p) => p.statut !== 'en_attente'));

	// Server time = client time + skew, so the countdown matches the server's 3-minute expiry.
	let now = $state(Date.now());
	$effect(() => {
		if (!pending.length) return;
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const msLeft = (p: Proposition) => toMs(p.expiresAt) - (now + skew);
	// Round up so « 0 s » never shows while time remains; cap at the proposal's lifetime so skew never shows 3 min 01 s.
	const secondsShown = (p: Proposition, ms: number) => Math.min(Math.ceil(ms / 1000), Math.round((toMs(p.expiresAt) - toMs(p.createdAt)) / 1000));
	const mmss = (s: number) => `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
	const short = (e: string) => `${e.slice(0, 4)} ${e.slice(4, 8)} ${e.slice(8, 12)}`.toUpperCase();

	let busy = $state<string | null>(null);
	let errors = $state<Record<string, string>>({});

	async function decide(p: Proposition, d: Decision) {
		busy = p.id;
		const err = await ondecide(p, d);
		errors = { ...errors, [p.id]: err ?? '' };
		busy = null;
		// The decided card leaves the list; keep keyboard users in the section instead of on <body>.
		await tick();
		if (document.activeElement === document.body) document.getElementById('props-title')?.focus();
	}
</script>

<section class="block" aria-labelledby="props-title">
	<h2 id="props-title" tabindex="-1">Propositions de l'IA</h2>

	{#if !pending.length}
		<p class="empty">Aucune proposition en attente. Quand votre IA appellera <code>proposer_mise</code>, elle apparaîtra ici.</p>
	{/if}

	<ul class="cards">
		{#each pending as p (p.id)}
			{@const ms = msLeft(p)}
			{@const open = ms > 0}
			{@const s = open ? secondsShown(p, ms) : 0}
			<li class="card" aria-labelledby="p-{p.id}">
				<p class="mono muted">Proposition · jeton n° {p.jeton}</p>
				<h3 id="p-{p.id}">
					<span class="dot" aria-hidden="true"></span> Miser le jeton {p.jeton} sur « {p.souvenir.title} »
				</h3>
				<dl class="facts">
					<div><dt class="mono">Souvenir</dt><dd>{p.souvenir.title}</dd></div>
					<div><dt class="mono">Jeton</dt><dd>n° {p.jeton} sur 3</dd></div>
					<div><dt class="mono">Empreinte</dt><dd class="mono" title={p.empreinte}>{short(p.empreinte)}</dd></div>
					<div><dt class="mono">Expire dans</dt><dd class="mono" class:urgent={s <= 30}>{open ? mmss(s) : 'expirée'}</dd></div>
				</dl>
				<div class="decide">
					<figure class="motif">
						<figcaption class="mono">Message de l'IA, non vérifié</figcaption>
						<blockquote>{p.motif || '(aucun motif)'}</blockquote>
					</figure>
					<div class="actions">
						<button type="button" class="label-btn choice" disabled={busy !== null || !open} onclick={() => decide(p, 'approuver')}>
							Approuver<span class="sr-only"> la mise sur {p.souvenir.title}</span>
						</button>
						<button type="button" class="label-btn choice" disabled={busy !== null || !open} onclick={() => decide(p, 'refuser')}>
							Refuser<span class="sr-only"> la mise sur {p.souvenir.title}</span>
						</button>
					</div>
				</div>
				{#if errors[p.id]}<p class="alert" role="alert">{errors[p.id]}</p>{/if}
			</li>
		{/each}
	</ul>

	{#if decided.length}
		<h3 class="sub">Déjà décidées</h3>
		<ul class="decided">
			{#each decided as p (p.id)}
				<li class:ok={p.statut === 'approuvee'}>
					<p class="line">
						<span class="mono">Jeton {p.jeton}</span>
						<span>{p.souvenir.title}</span>
						<strong class="mono">{STATUT[p.statut]}</strong>
					</p>
					{#if p.raison}<p class="raison">{p.raison}</p>{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.block { border-top: 3px solid var(--vermilion); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.9rem; }
	h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); scroll-margin-top: 4rem; }
	h3 { font-size: 1.2rem; }
	.sub { margin-top: 0.6rem; }
	.muted { color: var(--ink-soft); }
	.empty { font-style: italic; color: var(--ink-soft); }
	code { font-family: var(--mono); font-size: 0.85em; font-style: normal; }
	.cards, .decided { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 1rem; }
	.card { border: 2px solid var(--ink); padding: 1rem; display: flex; flex-direction: column; gap: 0.8rem; background: var(--paper); }
	.facts { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr)); gap: 0.6rem 1rem; }
	.facts div { display: flex; flex-direction: column; gap: 0.15rem; }
	dt { color: var(--ink-soft); }
	dd { margin: 0; }
	.urgent { color: var(--vermilion); }
	.motif { margin: 0; border: 1px dashed var(--ink-soft); padding: 0.6rem 0.8rem; }
	.motif figcaption { color: var(--ink-soft); margin-bottom: 0.3rem; }
	blockquote { margin: 0; font-style: italic; white-space: pre-wrap; overflow-wrap: anywhere; }
	/* Same size, same weight: the interface does not nudge toward approving. */
	.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
	.choice { width: 100%; }
	.decide { display: flex; flex-direction: column; gap: 0.8rem; }
	@media (min-width: 48rem) {
		.decide { display: grid; grid-template-columns: 1fr 18rem; align-items: start; }
	}
	.alert { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; color: var(--vermilion); }
	.decided li { border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); padding: 0.5rem 0; }
	.decided li.ok { border-left: 3px solid var(--vermilion); padding-left: 0.65rem; }
	.line { display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; align-items: baseline; }
	.raison { font-size: 0.9rem; color: var(--ink-soft); }
</style>
