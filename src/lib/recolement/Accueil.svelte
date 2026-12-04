<script lang="ts">
	/** The card at the door: the figure, why it could be wrong, and the whole visit in three lines. */
	let { chiffre, titre, webgl, tactile, keys, oncommencer, onvisiter }: { chiffre: string; titre: string | null; webgl: 'attente' | 'ok' | 'absent'; tactile: boolean; keys: string; oncommencer: () => void; onvisiter: () => void } = $props();
</script>

<section class="carton" aria-labelledby="accueil-title">
	<p class="mono kicker">Récolement · la salle d'enquête</p>
	<h1 id="accueil-title">Peut-on faire confiance à ce chiffre ?</h1>
	<p class="contexte">Dans le musée, chaque visiteur mise 3 jetons sur les souvenirs de 2046 qu'il veut sauver. Le musée annonce :</p>
	{#if titre}
		<p class="annonce"><strong>{chiffre}</strong> <span>des jetons pour « {titre} »</span></p>
	{:else}
		<p class="annonce"><span>la part de chaque souvenir, dès les premières mises</span></p>
	{/if}
	<p>Une seule donnée fausse suffit à le changer. <strong>Trois tables, trois erreurs à démasquer :</strong></p>
	<ol class="tour mono">
		<li>Trouver</li>
		<li>Comparer</li>
		<li>Décider</li>
	</ol>
	{#if webgl === 'ok'}
		<ul class="touches mono">
			{#if tactile}
				<li><kbd>Manette</kbd> marcher</li>
				<li><kbd>Glisser</kbd> regarder</li>
				<li><kbd>Toucher</kbd> s'approcher</li>
			{:else}
				<li><kbd>{keys}</kbd> marcher</li>
				<li><kbd>Souris</kbd> regarder</li>
				<li><kbd>E</kbd> agir</li>
			{/if}
		</ul>
	{:else if webgl === 'absent'}
		<p class="note">Votre appareil n'affiche pas la salle en 3D : l'enquête se joue quand même.</p>
	{:else}
		<p class="mono note">On allume la salle…</p>
	{/if}
	<div class="actions">
		<button class="label-btn accent" onclick={oncommencer}>Commencer à la table 1</button>
		{#if webgl === 'ok'}<button class="label-btn" onclick={onvisiter}>Visiter la salle d'abord</button>{/if}
	</div>
</section>

<style>
	.carton {
		max-width: 34rem;
		padding: clamp(1rem, 4vw, 1.75rem);
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		background: rgb(20 20 19 / 0.92);
		border: var(--rule);
	}
	.kicker {
		color: var(--ink-soft);
	}
	.contexte {
		color: var(--ink-soft);
	}
	/* The figure in question, as large as on the wall. */
	.annonce {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.8rem;
	}
	.annonce strong {
		font-size: clamp(2.4rem, 9vw, 3.4rem);
		font-weight: 500;
		line-height: 1;
		color: var(--brass);
	}
	.carton p strong {
		font-weight: 500;
	}
	/* The three beats of every table, in order. */
	.tour {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		counter-reset: temps;
	}
	.tour li {
		padding: 0.25rem 0.7rem;
		border: 1px solid var(--brass);
		color: var(--brass);
		counter-increment: temps;
	}
	.tour li::before {
		content: counter(temps) ' · ';
	}
	.touches {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		color: var(--ink-soft);
		text-transform: none;
	}
</style>
