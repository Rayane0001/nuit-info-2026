<script lang="ts">
	import { euros, layout, normalize, picture, type Product, type Raw, type Shape } from '#lib/boutique.ts';
	import BoutiqueView from '#lib/components/BoutiqueView.svelte';

	let { data } = $props();

	let jsonInput = $state('');
	let parseError = $state<string | null>(null);
	let custom = $state<{ product: Product; shape: Shape } | null>(null);

	function renderRaw(text: string) {
		parseError = null;
		try {
			const parsed = JSON.parse(text) as Raw;
			const product = normalize(parsed, 'test-jury');
			custom = { product, shape: layout(product) };
		} catch (e) {
			custom = null;
			parseError = `JSON Decathlon invalide : ${(e as Error).message}`;
		}
	}

	async function onFile(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		const text = await file.text();
		jsonInput = text;
		renderRaw(text);
	}
</script>

<svelte:head><title>Boutique du musée — Inventaire avant oubli</title></svelte:head>

<main class="shop">
	<p class="mono kicker"><a href="/">← Retour au couloir</a> · Boutique du musée · Description Produit Caméléon</p>
	<h1>S'équiper pour 2046</h1>
	<p class="lead">Chaque fiche change d'interface, de ton et d'outils à partir du seul JSON produit : un vélo devient une fiche d'atelier, une paire de chaussettes une fiche de vestiaire.</p>

	<ol class="shelf">
		{#each data.products as p, i (p.slug)}
			<li class={p.shapeName}>
				<img src={picture(p.image, 320)} alt="" width="160" height="160" loading="lazy" />
				<p class="mono">
					BOUT. {String(i + 1).padStart(2, '0')} · {p.nature}
					<span class="badge">{p.shapeName === 'atelier' ? 'Fiche d’atelier' : 'Fiche de vestiaire'} · {p.moduleCount} modules</span>
				</p>
				<h2><a href="/boutique/{p.slug}">{p.label}</a></h2>
				<p class="mono">dès {euros(p.price)}{p.pack > 1 ? ` le lot de ${p.pack} (${euros(p.price / p.pack)} / paire)` : ''}</p>
				<p class="mono mods">Modules déclenchés : {p.moduleIds.join(' · ')}</p>
			</li>
		{/each}
	</ol>

	<details class="lab">
		<summary class="mono">Tester la généralisation : charger un autre JSON Decathlon (sans changer de code)</summary>
		<p class="prose">Importez ou collez n'importe quel JSON produit Decathlon (format du défi) : le moteur calcule sa mise en page, ses modules et ses justifications en direct dans le navigateur, sans envoi au serveur.</p>
		<div class="lab-controls">
			<label class="label-btn file-btn">Importer un fichier .json<input type="file" accept=".json,application/json" onchange={onFile} /></label>
			{#if custom}<button type="button" class="label-btn" onclick={() => ((custom = null), (jsonInput = ''), (parseError = null))}>Effacer l'essai</button>{/if}
		</div>
		<label class="mono paste-label" for="json-paste">Ou coller le JSON ici</label>
		<textarea id="json-paste" rows="5" placeholder={'{ "webLabel": "...", "models": [...] }'} bind:value={jsonInput}></textarea>
		<button type="button" class="label-btn accent" disabled={!jsonInput.trim()} onclick={() => renderRaw(jsonInput)}>Générer la fiche caméléon</button>
		{#if parseError}<p class="err" role="alert">{parseError}</p>{/if}
	</details>

	{#if custom}
		<section class="preview" aria-label="Aperçu du JSON importé">
			<p class="mono preview-head">Fiche générée en direct depuis votre JSON · zéro code ajouté</p>
			<BoutiqueView product={custom.product} shape={custom.shape} liveJson={true} />
		</section>
	{/if}
</main>

<style>
	.shop { max-width: 64rem; margin: 0 auto; padding: 2.5rem clamp(1rem, 4vw, 3rem) 4rem; display: flex; flex-direction: column; gap: 1.5rem; }
	.kicker { color: var(--ink-soft); }
	h1 { font-size: clamp(2.2rem, 6vw, 3.8rem); font-weight: 400; margin: 0.2rem 0 0.4rem; }
	.lead { font-style: italic; max-width: var(--measure); padding-bottom: 1.2rem; border-bottom: 3px solid var(--ink); }
	.shelf { list-style: none; padding: 0; margin: 0; }
	.shelf li { display: grid; grid-template-columns: 7.5rem 1fr; column-gap: 1.2rem; row-gap: 0.25rem; padding: 1.2rem 0.9rem; border-bottom: var(--rule); position: relative; }
	.shelf li.atelier { border-left: 5px solid var(--ink); }
	.shelf li.vestiaire { border-left: 5px solid var(--vermilion); }
	img { grid-row: 1 / 5; width: 7.5rem; height: 7.5rem; object-fit: contain; background: #fff; border: var(--rule); align-self: center; }
	h2 { font-size: 1.45rem; font-weight: 500; margin: 0.1rem 0; }
	.badge { display: inline-block; border: 1px solid currentColor; padding: 0.05rem 0.4rem; margin-left: 0.4rem; font-size: 0.7rem; }
	.mods { color: var(--ink-soft); font-size: 0.74rem; }
	/* The whole row is the link target; the visible link stays the title. */
	h2 a::after { content: ''; position: absolute; inset: 0; }
	li:hover h2 a { color: var(--vermilion); }

	.lab { border: var(--rule); padding: 1rem 1.2rem; display: flex; flex-direction: column; gap: 0.8rem; }
	.lab summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
	.prose { max-width: 48rem; margin: 0.6rem 0; }
	.lab-controls { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 0.6rem; }
	.file-btn { position: relative; cursor: pointer; display: inline-flex; align-items: center; }
	.file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
	.paste-label { display: block; margin: 0.5rem 0 0.25rem; color: var(--ink-soft); }
	textarea { width: 100%; font-family: var(--mono); font-size: 0.82rem; background: var(--paper); color: var(--ink); border: var(--rule); padding: 0.6rem; margin-bottom: 0.6rem; }
	.err { color: var(--vermilion); border-left: 3px solid var(--vermilion); padding-left: 0.7rem; margin-top: 0.5rem; }
	.preview { border: 2px solid var(--vermilion); }
	.preview-head { background: var(--vermilion); color: var(--paper); padding: 0.5rem 1rem; margin: 0; }
</style>
