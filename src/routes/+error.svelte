<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>{page.status} — Inventaire avant oubli</title></svelte:head>

<main>
	<p class="mono">Erreur {page.status} · {page.error?.message}</p>
	<h1>{page.status === 404 ? 'Rien ne va plus.' : 'La table est fermée.'}</h1>
	<p>{page.status === 404 ? "Cette salle n'existe pas, ou plus : un souvenir que personne n'a misé. La maison ne rembourse pas les jetons perdus." : 'Le croupier a renversé la table. Revenez dans un instant.'}</p>
	<a class="label-btn" href="/">Revenir au 3 décembre 2026</a>
</main>

<style>
	main {
		min-height: 100svh;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-start;
		gap: 1rem;
		max-width: 38rem;
		margin: 0 auto;
		padding: 2rem;
	}
	h1 {
		font-size: clamp(2.6rem, 8vw, 4.5rem);
		font-weight: 400;
		color: var(--vermilion);
	}
	a {
		text-decoration: none;
	}
</style>
