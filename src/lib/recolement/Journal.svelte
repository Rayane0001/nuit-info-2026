<script lang="ts">
	import { CAS_LABELS, suivi, type Cas } from '#lib/recoleur.ts';
	import { DECISION_LABELS, MOTIF_LABELS, type Motif, type StoredJournalEntry } from '#lib/recolement.ts';

	/** `broken`: the first row whose seal no longer holds, -1 when none, nothing while the seals are being checked. `billet` names a ticket as the room does. */
	let { journal, broken, toVerify, billet }: { journal: StoredJournalEntry[]; broken: number | null; toVerify: number; billet: (ticket: string) => string } = $props();
	const fmtDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium' });
	const ia = $derived(suivi(journal));
</script>

<h2 id="journal-title">Journal des décisions</h2>
<p class="prose">
	Rien ne s'efface : chaque décision est scellée à la précédente. Une seule modifiée, et le fil rouge casse.{#if toVerify}
		{' '}<strong>{toVerify} à revérifier.</strong>{/if}
</p>
<p class="mono integrity" class:broken={broken !== null && broken >= 0} aria-live="polite">
	{#if broken === null}
		Vérification des sceaux…
	{:else if broken === -1}
		Journal intact : {journal.length} décision{journal.length > 1 ? 's' : ''}, aucune modifiée après coup
	{:else}
		Journal altéré : la décision n° {broken + 1} a été modifiée après coup
	{/if}
</p>
<!-- The AI's own figure can be checked like any other: how often the people who decided agreed with it. -->
{#if ia.total}<p class="mono suivi">Le Récoleur (IA) a été suivi {ia.suivis} fois sur {ia.total}.</p>{/if}

{#if journal.length}
	<!-- The latest first: the decision just taken is the one the visitor comes to see. -->
	<ol class="journal-list" reversed>
		{#each journal.toReversed() as entry, i (entry.id)}
			<li class:flagged={entry.decision === 'a_verifier'}>
				<p class="journal-row">
					<span class="mono">#{journal.length - i} · {fmtDate.format(entry.created_at)}</span>
					<strong>{DECISION_LABELS[entry.decision]}</strong>
					<span class="mono">billet {billet(entry.mise_ref.slice(0, 36))} · jeton {entry.mise_ref.slice(37)}</span>
				</p>
				<p class="journal-row sub">
					<span>Cause : {MOTIF_LABELS[entry.motif as Motif]}</span>
					{#if entry.cas && entry.avis}
						<span>{CAS_LABELS[entry.cas as Cas]} · l'IA proposait « {DECISION_LABELS[entry.avis]} » : {entry.decision === entry.avis ? 'suivie' : 'le visiteur en a décidé autrement'}</span>
					{/if}
					<span class="mono">sceau {entry.hash.slice(0, 10)}</span>
				</p>
			</li>
		{/each}
	</ol>
{:else}
	<p class="mono muted">Aucune décision pour l'instant : la vôtre sera la première.</p>
{/if}

<style>
	h2 {
		font-size: clamp(1.3rem, 3.5vw, 1.8rem);
		font-weight: 500;
	}
	.muted {
		color: var(--ink-soft);
	}
	.integrity {
		padding: 0.4rem 0.7rem;
		border: var(--rule);
	}
	.integrity.broken {
		border-color: var(--vermilion);
		color: var(--vermilion);
	}
	.journal-list {
		list-style: none;
		padding: 0;
		margin: 0;
		width: 100%;
		border-top: var(--rule);
	}
	.journal-list li {
		padding: 0.65rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.journal-list li.flagged {
		border-left: 3px solid var(--vermilion);
		padding-left: 0.65rem;
	}
	.journal-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1rem;
		align-items: baseline;
	}
	.journal-row.sub {
		font-size: 0.9rem;
		color: var(--ink-soft);
	}
</style>
