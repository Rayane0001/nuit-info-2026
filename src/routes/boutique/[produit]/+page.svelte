<script lang="ts">
	import { api } from '#lib/api.ts';
	import { passport } from '#lib/passport.svelte.ts';
	import { LEVELS, euros, levelGap, picture, type Level } from '#lib/boutique.ts';
	import ProductModule from '#lib/components/ProductModule.svelte';

	let { data } = $props();
	const p = $derived(data.product);
	const shape = $derived(data.shape);

	// Resets per product to the first colour in stock (else the first); the radios can still override it.
	let modelId = $derived((data.product.models.find((m) => m.sizes.some((s) => s.available)) ?? data.product.models[0]).id);
	const model = $derived(p.models.find((m) => m.id === modelId)!);
	let level = $state<Level>('pratiquant');
	let simple = $state(false);
	let airy = $state(false);
	let speaking = $state(false);

	type Brief = { text: string; by: 'ia' | 'secours'; reason?: string };
	let summary = $state<Brief | null>(null);
	let summaryError = $state<string | null>(null);
	const gap = $derived(levelGap(p, level));
	// Plain reading keeps what decides a purchase: price, size, limits.
	const ESSENTIAL = ['promo', 'lot', 'taille', 'pointure', 'limite'];
	const shown = $derived(simple ? shape.modules.filter((m) => ESSENTIAL.includes(m.id)) : shape.modules);

	$effect(() => {
		const key = `${p.slug}:${level}`;
		summary = null;
		summaryError = null;
		api<Brief>(`/api/boutique?produit=${p.slug}&niveau=${level}`)
			.then((b) => key === `${p.slug}:${level}` && (summary = b))
			.catch((e) => (summaryError = e.message));
	});

	const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
	function listen() {
		if (speaking) return speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(`${p.label}. ${euros(model.price)}. ${summary?.text ?? p.catchline}`);
		u.lang = 'fr-FR';
		u.onend = u.onerror = () => (speaking = false);
		speaking = true;
		speechSynthesis.speak(u);
	}
</script>

<svelte:head><title>{p.label} — Boutique du musée</title></svelte:head>

<main class="product {shape.name}" class:simple class:airy>
	<p class="mono kicker"><a href="/boutique">← Boutique du musée</a> · fiche {shape.name === 'atelier' ? 'd’atelier' : 'de vestiaire'}</p>

	<header class="hero">
		{#if !simple}<img src={picture(model.image)} alt={model.label} width="640" height="640" />{/if}
		<div>
			<p class="mono">{p.nature} · {model.color}</p>
			<h1>{p.label}</h1>
			<p class="price">{euros(model.price)}{p.pack > 1 ? ` le lot de ${p.pack}` : ''}</p>
			{#if !model.sizes.some((s) => s.available)}<p class="mono soldout">Épuisé dans ce coloris</p>{/if}
			<p class="mono">{p.rating.note.toLocaleString('fr-FR')} / 5 · {p.rating.count.toLocaleString('fr-FR')} avis (note et nombre fournis par Decathlon)</p>
			{#if p.models.length > 1}
				<fieldset class="swatches">
					<legend class="mono">Coloris</legend>
					{#each p.models as m (m.id)}
						<label title={m.label}><input type="radio" name="coloris" value={m.id} bind:group={modelId} /><span class="swatch" style="--c: {m.hexa}"></span><span class="sr-only">{m.color}, {euros(m.price)}</span></label>
					{/each}
				</fieldset>
			{/if}
		</div>
	</header>

	<section class="controls" aria-label="Adapter la fiche">
		<fieldset>
			<legend class="mono">Votre niveau</legend>
			{#each Object.entries(LEVELS) as [id, label] (id)}
				<label class="choice"><input type="radio" name="niveau" value={id} bind:group={level} onchange={() => passport.stamp('boutique')} /> {label}</label>
			{/each}
		</fieldset>
		<div class="modes" role="group" aria-label="Mode de lecture">
			<button class="label-btn" aria-pressed={simple} onclick={() => (simple = !simple)}>Lecture simple</button>
			<button class="label-btn" aria-pressed={airy} onclick={() => (airy = !airy)}>Typographie aérée</button>
			<button class="label-btn" aria-pressed={speaking} disabled={!canSpeak} onclick={listen}>{canSpeak ? (speaking ? 'Arrêter' : 'Écouter') : 'Audio indisponible ici'}</button>
		</div>
	</section>

	<section class="brief" aria-live="polite" aria-labelledby="brief-title">
		<h2 id="brief-title" class="mono">En bref, pour vous</h2>
		{#if summaryError}
			<p role="alert">{summaryError}</p>
		{:else if summary}
			<p class="brief-text">{summary.text}</p>
			<p class="mono by">{summary.by === 'ia' ? 'Reformulé par une IA à partir de la fiche, sans chiffre ajouté' : 'Texte repris tel quel de la fiche Decathlon : la reformulation par IA n’a pas répondu.'}</p>
		{:else}
			<p class="mono">Le vendeur relit la fiche…</p>
		{/if}
		{#if gap}<p class="gap">{gap}</p>{/if}
	</section>

	{#each shown as m (m.id)}
		<ProductModule id={m.id} product={p} {model} {level} />
	{/each}

	<details class="why">
		<summary class="mono">Pourquoi cette mise en page ?</summary>
		<p>{shape.why}</p>
		<h3 class="mono">Modules affichés, dans cet ordre</h3>
		<ol>{#each shape.modules as m (m.id)}<li><strong>{m.id}</strong> ← <code>{m.why}</code></li>{/each}</ol>
		<h3 class="mono">Modules écartés</h3>
		<ul>{#each shape.omitted as m (m.id)}<li><strong>{m.id}</strong> : {m.why}</li>{/each}</ul>
		<p class="mono">Ajouter un fichier JSON Decathlon dans <code>src/data/decathlon/</code> crée une nouvelle fiche, sans une ligne de code.</p>
	</details>
</main>

<style>
	.product { max-width: 58rem; margin: 0 auto; padding: 3rem clamp(1rem, 4vw, 3rem) 4rem; display: flex; flex-direction: column; gap: 2rem; }
	.kicker { color: var(--ink-soft); }
	.hero { display: grid; gap: 1.5rem; border-bottom: 3px solid var(--ink); padding-bottom: 1.5rem; }
	.hero img { width: 100%; max-width: 22rem; height: auto; aspect-ratio: 1; object-fit: contain; background: #fff; border: var(--rule); }
	h1 { font-size: clamp(1.9rem, 5vw, 3rem); font-weight: 400; margin: 0.3rem 0 0.6rem; line-height: 1.1; }
	.price { font-size: 2rem; color: var(--vermilion); }
	.soldout { color: var(--vermilion); }
	fieldset { border: 0; padding: 0; margin: 0.8rem 0 0; }
	legend { margin-bottom: 0.4rem; }
	.swatches label { display: inline-block; margin-right: 0.4rem; cursor: pointer; }
	.swatches input { position: absolute; opacity: 0; }
	.swatch { display: block; width: 2.2rem; height: 2.2rem; background: var(--c); border: 1px solid var(--ink); }
	.swatches input:checked + .swatch { outline: 3px solid var(--vermilion); outline-offset: 2px; }
	.swatches input:focus-visible + .swatch { outline: 3px solid var(--ink); outline-offset: 4px; }
	.controls { display: flex; flex-wrap: wrap; gap: 1rem 2rem; align-items: end; border-block: var(--rule); padding: 1rem 0; }
	.choice { margin-right: 1rem; white-space: nowrap; min-height: 44px; display: inline-flex; align-items: center; gap: 0.35rem; }
	.choice input { accent-color: var(--vermilion); width: 1.1rem; height: 1.1rem; }
	.modes { display: flex; flex-wrap: wrap; gap: 0.6rem; }
	.brief { border-left: 3px solid var(--vermilion); padding-left: 1rem; }
	.brief-text { font-size: 1.25rem; max-width: 44rem; margin: 0.4rem 0; }
	.by, .gap { color: var(--ink-soft); }
	.gap { font-style: italic; margin-top: 0.5rem; }
	.why { border: var(--rule); padding: 0.8rem 1rem; }
	.why summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
	.why h3 { margin-top: 1rem; }
	.why li { margin: 0.3rem 0; }
	code { font-family: var(--mono); font-size: 0.85em; overflow-wrap: anywhere; }
	@media (min-width: 761px) {
		.hero { grid-template-columns: 22rem 1fr; }
		.atelier .hero { grid-template-columns: 1fr 22rem; }
		.atelier .hero img { order: 2; }
	}
	.simple { font-size: 1.2rem; }
	.simple .hero { grid-template-columns: 1fr; }
	.airy { font-family: Verdana, Tahoma, system-ui, sans-serif; letter-spacing: 0.04em; word-spacing: 0.16em; line-height: 1.8; }
	.airy :global(h1), .airy :global(h2), .airy :global(h3) { font-family: inherit; }
</style>
