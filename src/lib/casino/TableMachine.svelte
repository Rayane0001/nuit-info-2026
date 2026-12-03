<script lang="ts">
	import type { BluffCard } from '#lib/collection.ts';
	import Bilan from './Bilan.svelte';
	import { JACKPOT, MAX_STAKE, REELS, paysLine, respin, tirage } from './jeux.ts';
	import { plural, type Partie } from './partie.svelte.ts';
	import type { Part } from './plan.ts';

	let { partie }: { partie: Partie } = $props();

	let stake = $state(1);
	let phase = $state<'mise' | 'garde' | 'devoile' | 'cartel'>('mise');
	let order = $state.raw<BluffCard[]>([]);
	let held = $state([false, false, false]);
	let line = $state.raw<BluffCard[]>([]);
	let back = $state(0);
	const most = $derived(Math.min(MAX_STAKE, partie.pile));
	const kept = $derived(held.filter(Boolean).length);

	$effect(() => {
		partie.salle?.talk(phase === 'garde');
	});

	async function lever() {
		if (phase !== 'mise' || partie.busy) return;
		stake = Math.min(stake, most);
		order = tirage(partie.seed * 31 + partie.played);
		held = [false, false, false];
		partie.open(stake);
		partie.said = 'Le levier est tiré.';
		await partie.shows(partie.salle?.pull([null, null, null]), 3);
		phase = 'garde';
		partie.said = `Trois découvertes sur la ligne : ${order.slice(0, REELS).map((c) => c.title).join(' ; ')}. Gardez celles que vous croyez nées d'un accident.`;
	}

	async function reveal() {
		if (phase !== 'garde') return;
		const final = respin(order, held);
		phase = 'devoile';
		await partie.shows(partie.salle?.pull(final.map((c) => c.accident), held), 4);
		line = final;
		back = stake * paysLine(final);
		phase = 'cartel';
		const real = final.filter((c) => c.accident).length;
		partie.said = `${real} vrai${real > 1 ? 's' : ''} hasard${real > 1 ? 's' : ''} sur trois. ${back ? `${plural(back)} reviennent dans la pile commune.` : 'Mise perdue.'}`;
		await partie.close(stake, back);
	}

	function onpart(part: Part) {
		if (part.kind === 'levier') phase === 'mise' ? lever() : reveal();
		else if (part.kind === 'rouleau' && phase === 'garde') held[part.n] = !held[part.n];
	}
	// The same moves, made on the machine itself in the room.
	$effect(() => {
		partie.onpart = onpart;
		return () => {
			if (partie.onpart === onpart) partie.onpart = null;
		};
	});
</script>

{#if phase === 'cartel'}
	<article class="cartel" aria-labelledby="ligne-title">
		<p class="annee {back ? 'zero' : 'futur'}"><span class="mono">La ligne s'arrête sur</span> {line.filter((c) => c.accident).length} / {REELS}</p>
		<h1 id="ligne-title">{back ? 'Trois hasards heureux.' : 'La ligne est rompue.'}</h1>
		<ol class="ligne">
			{#each line as c (c.id)}
				<li class:vrai={c.accident}>
					<p><span class="signe" aria-hidden="true">{c.accident ? '◆' : '✕'}</span> <strong>{c.title}</strong> <span class="mono">· {c.year}</span></p>
					<p>{c.truth} <a class="mono" href={c.source} target="_blank" rel="noopener">Source ↗</a></p>
				</li>
			{/each}
		</ol>
		<ul class="comptes">
			<li class:win={back > 0}><span>Vous · {plural(stake)} sur la ligne</span> <span class="mono">{back ? `×${JACKPOT} → ${back}` : 'perdu'}</span></li>
		</ul>
		<Bilan {partie} {back} total={stake} onnext={() => (phase = 'mise')} />
	</article>
{:else if phase === 'mise'}
	<p class="mono">Machine à sous · hasards heureux</p>
	<h1>Trois découvertes, combien d'accidents ?</h1>
	<p>La machine tire trois découvertes réelles. Gardez celles que vous croyez nées d'un accident, relancez les autres une fois. Trois vrais hasards alignés paient ×{JACKPOT} ; toute autre ligne est perdue.</p>
	<p class="mono note">Ici l'IA ne mise pas : elle tient la pile et vous regarde trier le hasard du travail.</p>
	{#if partie.salle}<p class="mono note">Dans la salle : cliquez le levier pour tirer, un rouleau pour le garder.</p>{/if}
	<div class="actions" role="group" aria-label="Votre mise">
		<p class="mono">Votre mise</p>
		{#each Array.from({ length: MAX_STAKE }, (_, i) => i + 1) as n (n)}
			<button class="label-btn" aria-pressed={Math.min(stake, most) === n} disabled={n > most} onclick={() => (stake = n)}>{plural(n)}</button>
		{/each}
	</div>
	<div class="actions">
		<button class="label-btn accent" disabled={partie.busy || most < 1} onclick={lever}>Tirer le levier</button>
	</div>
{:else}
	<p class="mono">Sur la ligne · {plural(stake)} en jeu</p>
	<h1>Lesquelles sont nées d'un accident ?</h1>
	<ol class="ligne">
		{#each order.slice(0, REELS) as c, i (c.id)}
			<li>
				<p><strong>{c.title}</strong> <span class="mono">· {c.year}</span></p>
				<button class="label-btn" aria-pressed={held[i]} disabled={phase !== 'garde'} onclick={() => (held[i] = !held[i])}>{held[i] ? 'Gardée' : 'Garder'}<span class="sr-only"> : {c.title}</span></button>
			</li>
		{/each}
	</ol>
	<div class="actions">
		<button class="label-btn accent" disabled={phase !== 'garde'} onclick={reveal}>{kept === REELS ? 'Dévoiler la ligne' : kept ? `Relancer ${REELS - kept === 1 ? "l'autre" : 'les autres'}` : 'Tout relancer'}</button>
	</div>
{/if}

<style>
	.ligne {
		list-style: none;
		margin: 0;
		padding: 0;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.ligne li {
		border-left: 3px solid var(--ink-soft);
		padding-left: 0.8rem;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.35rem;
	}
	.ligne li.vrai {
		border-left-color: var(--brass);
	}
	.signe {
		color: var(--vermilion);
	}
	.vrai .signe {
		color: var(--brass);
	}
</style>
