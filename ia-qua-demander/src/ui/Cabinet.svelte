<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Billet from './Billet.svelte';
	import Pourquoi from './Pourquoi.svelte';
	import Propositions from './Propositions.svelte';
	import Registre from './Registre.svelte';
	import Visite from './Visite.svelte';
	import { CabinetError, decider, lireCabinet, ouvrirVisite, toMs, type Decision, type EtatCabinet, type Proposition } from './cabinet-api.ts';

	let { origin }: { origin: string } = $props();

	const POLL_MS = 2000;

	let phase = $state<'chargement' | 'sans-visite' | 'visite' | 'erreur'>('chargement');
	let etat = $state<EtatCabinet | null>(null);
	let skew = $state(0);
	let loadError = $state('');
	let pollError = $state('');
	let opening = $state(false);
	let openError = $state('');
	let announce = $state('');
	let expired = $state('');

	let inflight = false;
	let known: Set<string> | null = null;

	// One timer, re-armed after each answer: requests never overlap, a decision's own refresh resets it, hidden tabs stop polling.
	let timer: ReturnType<typeof setTimeout> | undefined;
	function schedule() {
		clearTimeout(timer);
		if (phase === 'visite' && document.visibilityState === 'visible') timer = setTimeout(refresh, POLL_MS);
	}

	async function refresh() {
		if (inflight) return;
		inflight = true;
		try {
			const next = await lireCabinet();
			if (!next) {
				etat = null;
				phase = 'sans-visite';
				return;
			}
			skew = toMs(next.now) - Date.now();
			const fresh = next.propositions.filter((p) => p.statut === 'en_attente' && known && !known.has(p.id));
			if (fresh.length)
				announce = fresh.map((p) => `Nouvelle proposition de l'IA : jeton ${p.jeton} sur « ${p.souvenir.title} ».`).join(' ');
			known = new Set(next.propositions.map((p) => p.id));
			etat = next;
			phase = 'visite';
			pollError = '';
		} catch (e) {
			if (e instanceof CabinetError && e.status === 401) {
				etat = null;
				expired = e.message;
				phase = 'sans-visite';
			} else if (etat) pollError = `Liaison interrompue, nouvel essai dans 2 s : ${(e as Error).message}`;
			else {
				loadError = (e as Error).message;
				phase = 'erreur';
			}
		} finally {
			inflight = false;
			schedule();
		}
	}

	async function open() {
		opening = true;
		openError = '';
		expired = '';
		try {
			await ouvrirVisite();
			await refresh();
			await tick();
			document.getElementById('billet-title')?.focus();
		} catch (e) {
			openError = (e as Error).message;
		} finally {
			opening = false;
		}
	}

	async function ondecide(p: Proposition, d: Decision): Promise<string | null> {
		try {
			const r = await decider(p.id, d, p.empreinte);
			const verdict = { approuvee: 'approuvée', refusee: 'refusée', expiree: 'expirée', caduque: 'caduque', en_attente: 'en attente' }[r.statut];
			announce = `Proposition « ${p.souvenir.title} » ${verdict}.${r.raison ? ` ${r.raison}` : ''}`;
			return null;
		} catch (e) {
			return (e as Error).message;
		} finally {
			await refresh();
		}
	}

	onMount(() => {
		refresh();
		const onVisibility = () => (document.visibilityState === 'visible' && phase === 'visite' ? refresh() : clearTimeout(timer));
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			clearTimeout(timer);
		};
	});

	const pendingCount = $derived(etat ? etat.propositions.filter((p) => p.statut === 'en_attente').length : 0);
	const pendingLabel = $derived(`${pendingCount} proposition${pendingCount > 1 ? 's' : ''} en attente`);
	const hhmmss = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium' });
	const hhmm = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });
	// Server clock only: elapsed = server now − server startedAt, refreshed on every poll.
	const elapsed = $derived(etat?.startedAt == null ? null : Math.max(0, Math.floor((toMs(etat.now) - toMs(etat.startedAt)) / 1000)));

	const mine = $derived(etat ? etat.jetons.places.map((j) => j.souvenir) : []);
</script>

<svelte:head>
	<title>{pendingCount ? `(${pendingCount}) proposition${pendingCount > 1 ? 's' : ''} en attente — ` : ''}Cabinet du Conservateur — Inventaire avant oubli</title>
</svelte:head>

<main class="cabinet" class:open={phase === 'visite'}>
	{#if pendingCount}
		<a class="pending-bar mono" href="#props-title"><span class="dot" aria-hidden="true"></span> {pendingLabel} · décider</a>
	{/if}
	<header class="hero" class:compact={phase === 'visite'}>
		<p class="mono muted">Cabinet du Conservateur · défi « IA qu'à demander »</p>
		<h1>Votre IA visite le musée.<br />Seul ce navigateur peut approuver.</h1>
		<p class="lead">
			Une IA branchée sur le musée peut lire chaque cartel et proposer ses trois mises. Aucune n'entre au registre sans une approbation donnée depuis ce navigateur, sur cette page.
		</p>
	</header>

	<p class="sr-only" aria-live="polite" role="status">{announce}</p>

	{#if phase === 'chargement'}
		<p class="mono" role="status">Ouverture du cabinet…</p>
	{:else if phase === 'erreur'}
		<div class="alert" role="alert">
			<p>Cabinet injoignable : {loadError}</p>
			<button type="button" class="label-btn" onclick={() => ((phase = 'chargement'), refresh())}>Réessayer</button>
		</div>
	{:else if phase === 'sans-visite'}
		<section class="start" aria-labelledby="start-title">
			<h2 id="start-title" class="sr-only">Ouvrir une visite</h2>
			{#if expired}<p class="alert" role="alert">{expired}</p>{/if}
			<button type="button" class="label-btn accent big" disabled={opening} onclick={open}>
				{opening ? 'Ouverture…' : 'Ouvrir une visite pour mon IA'}
			</button>
			<p class="muted">Vous recevrez un billet à donner à votre IA, valable deux heures.</p>
			{#if openError}<p class="alert" role="alert">{openError}</p>{/if}
		</section>
		<Pourquoi />
	{:else if etat}
		<p class="arrival mono" class:waiting={elapsed === null}>
			{#if elapsed === null}
				En attente de votre IA — l'horloge démarre à sa première visite
			{:else}
				Votre IA est arrivée à {hhmmss.format(toMs(etat.startedAt!))} · horloge des souvenirs : {Math.floor(elapsed / 60)} min {String(elapsed % 60).padStart(2, '0')} s
			{/if}
			· visite valable jusqu'à {hhmm.format(toMs(etat.expiresAt))}
		</p>
		{#if pollError}<p class="alert" role="alert">{pollError}</p>{/if}
		<Propositions propositions={etat.propositions} {skew} {ondecide} />
		<Billet billet={etat.billet} {origin} />
		<div class="cols">
			<Visite {etat} />
			<Registre registre={etat.registre} {mine} />
		</div>
		<Pourquoi />
	{/if}

	<nav class="back" aria-label="Navigation musée">
		<a href="/">← Retour au couloir</a>
	</nav>
</main>

<style>
	.cabinet {
		max-width: 64rem;
		margin: 0 auto;
		padding: 3rem clamp(1rem, 4vw, 3rem) 4rem;
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
	}
	.hero { border-bottom: 3px solid var(--ink); padding-bottom: 1.4rem; }
	/* Once a visit is open the decisions matter most: a tighter rhythm keeps them in the first screen. */
	.cabinet.open { gap: 1.25rem; padding-top: 1.5rem; }
	.hero.compact { padding-bottom: 0.8rem; }
	.hero.compact h1 { font-size: clamp(1.6rem, 4vw, 2.3rem); margin: 0.25rem 0 0; }
	.hero.compact .lead { display: none; }
	/* Pending decisions stay on screen wherever the visitor has scrolled. */
	.pending-bar {
		position: sticky;
		top: 0;
		z-index: 2;
		margin: -1.5rem calc(-1 * clamp(1rem, 4vw, 3rem)) 0;
		padding: 0.8rem clamp(1rem, 4vw, 3rem);
		background: var(--ink);
		color: var(--paper);
		text-decoration: none;
		font-size: 0.8rem;
		min-height: 44px;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.pending-bar:hover { color: var(--paper); text-decoration: underline; }
	.arrival { border: var(--rule); padding: 0.6rem 0.8rem; text-transform: none; letter-spacing: 0.02em; font-size: 0.8rem; }
	.arrival.waiting { border-color: var(--vermilion); color: var(--vermilion); }
	h1 { font-size: clamp(2.1rem, 6vw, 3.8rem); font-weight: 400; margin: 0.35rem 0 0.7rem; }
	.lead { font-style: italic; max-width: var(--measure); }
	.muted { color: var(--ink-soft); }
	.start { display: flex; flex-direction: column; gap: 0.7rem; align-items: flex-start; }
	.big { font-size: 0.95rem; padding: 0.9em 1.4em; }
	.alert { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; color: var(--vermilion); display: flex; flex-direction: column; gap: 0.6rem; align-items: flex-start; }
	.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); gap: 2rem; align-items: start; }
	.back { border-top: var(--rule); padding-top: 1.2rem; font-size: 1.1rem; }
</style>
