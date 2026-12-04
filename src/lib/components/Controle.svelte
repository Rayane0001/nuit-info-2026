<script lang="ts">
	import { api } from '#lib/api.ts';
	import { memoryIds } from '#lib/collection.ts';
	import type { Count, Mise } from '#lib/ledger.ts';
	import { CAS, controler } from '#lib/recoleur.ts';

	/**
	 * The museum's verdict on its own result, stamped beside it: the Récolement room's two controls, run on the real ledger.
	 * `total`: the jetons the result counts. The controls run once it has settled, on a ledger that holds at least those rows:
	 * rows are only ever added, so a later ledger found clean clears the result shown. No count here, it could differ from the result's by a jeton just posed.
	 */
	let { total }: { total: number } = $props();
	let anomalies = $state<number | null>(null);
	let erreur = $state<string | null>(null);

	$effect(() => {
		void total;
		let perime = false;
		// The visitor's three jetons land one after the other: the whole ledger is read once they are in, not three times.
		const attente = setTimeout(
			() =>
				api<{ mises: Mise[]; compteur: Count[] }>('/api/registre').then(
					({ mises, compteur }) => {
						if (perime) return;
						const trouve = controler(mises, compteur, memoryIds);
						[anomalies, erreur] = [CAS.reduce((n, cas) => n + trouve[cas], 0), null];
					},
					(e: Error) => {
						if (!perime) erreur = e.message;
					}
				),
			800
		);
		return () => {
			perime = true;
			clearTimeout(attente);
		};
	});
</script>

<a class="controle" href="/recolement">
	{#if erreur}
		<span class="mono tampon alerte">Non contrôlé</span>
		<span role="alert">Contrôle impossible : {erreur}</span>
	{:else if anomalies !== null}
		<span class="mono tampon" class:alerte={anomalies > 0}>{anomalies ? 'À vérifier' : 'Fiable'}</span>
		<span>Registre contrôlé : {anomalies ? `${anomalies} anomalie${anomalies > 1 ? 's' : ''}` : 'aucun jeton en double, aucun incohérent, aucun manquant'}.</span>
	{:else}
		<span class="mono">Contrôle du registre…</span>
	{/if}
	<span class="suite">Voir la preuve →</span>
</a>

<style>
	.controle {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.9rem;
		margin-bottom: 1rem;
		color: var(--ink);
		text-decoration: none;
		font-size: 0.95rem;
	}
	/* Stamped like the verdict on the wall of the room it leads to. */
	.tampon {
		padding: 0.15rem 0.6rem;
		border: 2px solid var(--brass);
		color: var(--brass);
		font-size: 1.05rem;
		transform: rotate(-2deg);
	}
	.tampon.alerte {
		border: 2px dashed var(--vermilion);
		color: var(--vermilion);
	}
	.suite {
		color: var(--brass);
		text-decoration: underline;
		white-space: nowrap;
	}
</style>
