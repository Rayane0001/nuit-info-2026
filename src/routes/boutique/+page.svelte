<script lang="ts">
	import { euros, picture } from '#lib/boutique.ts';

	let { data } = $props();
</script>

<svelte:head><title>Boutique du musée — Inventaire avant oubli</title></svelte:head>

<main class="shop">
	<p class="mono kicker"><a href="/">← Retour au couloir</a> · Boutique du musée</p>
	<h1>S'équiper pour 2046</h1>
	<p class="lead">Chaque fiche est composée par les données de l'objet lui-même : un vélo ne se présente pas comme une paire de chaussettes.</p>
	<ol class="shelf">
		{#each data.products as p, i (p.slug)}
			<li>
				<img src={picture(p.image, 320)} alt="" width="160" height="160" loading="lazy" />
				<p class="mono">BOUT. {String(i + 1).padStart(2, '0')} · {p.nature}</p>
				<h2><a href="/boutique/{p.slug}">{p.label}</a></h2>
				<p class="mono">dès {euros(p.price)}{p.pack > 1 ? ` le lot de ${p.pack}` : ''}</p>
			</li>
		{/each}
	</ol>
</main>

<style>
	.shop { max-width: 58rem; margin: 0 auto; padding: 3rem clamp(1rem, 4vw, 3rem) 4rem; }
	.kicker { color: var(--ink-soft); }
	h1 { font-size: clamp(2.2rem, 6vw, 3.8rem); font-weight: 400; margin: 0.4rem 0 0.6rem; }
	.lead { font-style: italic; max-width: var(--measure); padding-bottom: 1.4rem; border-bottom: 3px solid var(--ink); }
	.shelf { list-style: none; padding: 0; margin: 0; }
	.shelf li { display: grid; grid-template-columns: 7rem 1fr; grid-template-rows: auto auto 1fr; column-gap: 1.2rem; padding: 1.2rem 0; border-bottom: var(--rule); position: relative; }
	img { grid-row: 1 / 4; width: 7rem; height: 7rem; object-fit: contain; background: #fff; border: var(--rule); }
	h2 { font-size: 1.5rem; font-weight: 500; }
	/* The whole row is the link target; the visible link stays the title. */
	h2 a::after { content: ''; position: absolute; inset: 0; }
	li:hover h2 a { color: var(--vermilion); }
</style>
