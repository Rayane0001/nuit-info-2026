<script lang="ts">
	import { onDestroy } from 'svelte';
	import { api } from '#lib/api.ts';
	import { passport } from '#lib/passport.svelte.ts';
	import { LEVELS, brief, colorTheme, euros, levelGap, picture, type Level, type Product, type Shape } from '#lib/boutique.ts';
	import ProductModule from '#lib/components/ProductModule.svelte';

	type Sibling = { slug: string; label: string; shape: 'atelier' | 'vestiaire' };
	let {
		product: p,
		shape,
		siblings = [],
		liveJson = false
	}: { product: Product; shape: Shape; siblings?: Sibling[]; liveJson?: boolean } = $props();

	let modelId = $derived((p.models.find((m) => m.sizes.some((s) => s.available)) ?? p.models[0]).id);
	const model = $derived(p.models.find((m) => m.id === modelId) ?? p.models[0]);
	let photoIndex = $state(0);
	$effect(() => {
		void model.id;
		photoIndex = 0;
	});

	let level = $state<Level>('pratiquant');
	let simple = $state(false);
	let airy = $state(false);
	let contrast = $state(false);
	let speaking = $state(false);

	type Brief = { text: string; by: 'ia' | 'secours'; reason?: string };
	let summary = $state<Brief | null>(null);
	let summaryError = $state<string | null>(null);
	const gap = $derived(levelGap(p, level));
	const ESSENTIAL = ['promo', 'lot', 'taille', 'pointure', 'limite'];
	const shown = $derived(simple ? shape.modules.filter((m) => ESSENTIAL.includes(m.id)) : shape.modules);
	const keySpecs = $derived(p.specs.slice(0, 6));

	$effect(() => {
		if (liveJson) {
			summary = { text: brief(p, level), by: 'secours' };
			summaryError = null;
			return;
		}
		const key = `${p.slug}:${level}`;
		summary = null;
		summaryError = null;
		api<Brief>(`/api/boutique?produit=${p.slug}&niveau=${level}`)
			.then((b) => key === `${p.slug}:${level}` && (summary = b))
			.catch((e) => (summaryError = e.message));
	});

	const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
	function stopSpeech() {
		if (canSpeak && speaking) speechSynthesis.cancel();
		speaking = false;
	}
	function listen() {
		if (speaking) return stopSpeech();
		const parts = [p.label, euros(model.price), summary?.text ?? p.catchline, p.restriction].filter(Boolean);
		const u = new SpeechSynthesisUtterance(parts.join('. '));
		u.lang = 'fr-FR';
		u.onend = u.onerror = () => (speaking = false);
		speaking = true;
		speechSynthesis.speak(u);
	}
	onDestroy(stopSpeech);

	const theme = $derived(colorTheme(model.hexa));
</script>

<div
	class="product {shape.name} tone-{theme.tone}"
	class:simple
	class:airy
	class:contrast
	style:--swatch={theme.swatch}
	style:--hero-bg={theme.surface}
	style:--hero-fg={theme.ink}
	style:--hero-soft={theme.inkSoft}
	style:--accent={theme.accent}
	style:--hero-border={theme.border}
>
	{#if !liveJson}
		<nav class="bar" aria-label="Navigation boutique">
			<p class="mono kicker"><a href="/boutique">← Boutique du musée</a> · fiche {shape.name === 'atelier' ? 'd’atelier' : 'de vestiaire'}</p>
			{#if siblings.length > 1}
				<div class="switch" aria-label="Comparer la mise en page caméléon">
					<span class="mono switch-label">Comparer :</span>
					{#each siblings as s (s.slug)}
						<a href="/boutique/{s.slug}" class="mono pill" class:active={s.slug === p.slug} aria-current={s.slug === p.slug ? 'page' : undefined}>
							{s.shape === 'atelier' ? 'Atelier' : 'Vestiaire'} · {s.slug}
						</a>
					{/each}
				</div>
			{/if}
		</nav>
	{/if}

	<header class="hero">
		{#if !simple && model.images.length}
			<div class="gallery">
				<!-- All views of the active colour stay decoded in a stack so switching thumbnails has zero network latency. -->
				<div class="stage">
					{#each model.images as url, i (url)}
						<img
							class="main-img"
							class:shown={i === photoIndex}
							src={picture(url, 640)}
							alt="{model.label} — vue {i + 1}"
							width="640"
							height="640"
							decoding="async"
							fetchpriority={i === 0 ? 'high' : 'low'}
							aria-hidden={i !== photoIndex}
						/>
					{/each}
				</div>
				{#if model.images.length > 1}
					<div class="thumbs" role="group" aria-label="Photos du produit ({model.images.length})">
						{#each model.images as url, i (url)}
							<button type="button" class="thumb" class:on={i === photoIndex} aria-label="Vue {i + 1} sur {model.images.length}" aria-pressed={i === photoIndex} onclick={() => (photoIndex = i)}>
								<img src={picture(url, 140)} alt="" width="72" height="72" decoding="async" />
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
		<div class="hero-copy">
			<p class="mono badge">{shape.name === 'atelier' ? 'Fiche d’atelier · matériel' : 'Fiche de vestiaire · textile'}{#if p.brand} · {p.brand}{/if}</p>
			<p class="mono meta-line">{p.nature} · {model.color}</p>
			<h1>{p.label}</h1>
			<p class="price-row">
				<span class="price">{euros(model.price)}</span>
				{#if model.previousPrice}<s class="prev">{euros(model.previousPrice)}</s>{/if}
				{#if p.pack > 1}<span class="mono per-unit">soit {euros(model.price / p.pack)} / paire (lot de {p.pack})</span>{/if}
			</p>
			{#if !model.sizes.some((s) => s.available)}<p class="mono soldout">Épuisé dans ce coloris</p>{/if}
			{#if p.rating.count > 0}
				<p class="mono rating">{p.rating.note.toLocaleString('fr-FR')} / 5 · {p.rating.count.toLocaleString('fr-FR')} avis (note et nombre fournis par Decathlon)</p>
			{/if}
			{#if p.models.length > 1}
				<fieldset class="swatches">
					<legend class="mono">Coloris ({p.models.length})</legend>
					{#each p.models as m (m.id)}
						<label class="swatch-pill" title={m.label}>
							<input type="radio" name="coloris-{p.slug}" value={m.id} bind:group={modelId} />
							<span class="swatch-chip"><span class="swatch" style="--c: {m.hexa}"></span><span class="mono swatch-name">{m.color}</span></span>
							<span class="sr-only">, {euros(m.price)}</span>
						</label>
					{/each}
				</fieldset>
			{/if}
		</div>
	</header>

	{#if keySpecs.length && !simple}
		<ul class="telemetry" aria-label="Repères clés extraits du JSON">
			{#each keySpecs as s (s.label)}
				<li><span class="mono k">{s.label}</span><span class="v">{s.value}</span></li>
			{/each}
		</ul>
	{/if}

	<section class="controls" aria-label="Adapter la fiche">
		<fieldset>
			<legend class="mono">Votre niveau</legend>
			{#each Object.entries(LEVELS) as [id, label] (id)}
				<label class="choice"><input type="radio" name="niveau-{p.slug}" value={id} bind:group={level} onchange={() => passport.stamp('boutique')} /> {label}</label>
			{/each}
		</fieldset>
		<div class="modes" role="group" aria-label="Modes d'accessibilité">
			<button type="button" class="label-btn" aria-pressed={simple} onclick={() => (simple = !simple)}>Lecture simple</button>
			<button type="button" class="label-btn" aria-pressed={airy} onclick={() => (airy = !airy)}>Typographie aérée</button>
			<button type="button" class="label-btn" aria-pressed={contrast} onclick={() => (contrast = !contrast)}>Contraste élevé</button>
			<button type="button" class="label-btn" aria-pressed={speaking} disabled={!canSpeak} onclick={listen}>{canSpeak ? (speaking ? 'Arrêter' : 'Écouter') : 'Audio indisponible ici'}</button>
		</div>
	</section>

	<section class="brief" aria-live="polite" aria-labelledby="brief-{p.slug}">
		<h2 id="brief-{p.slug}" class="mono">En bref, pour vous · {LEVELS[level]}</h2>
		{#if summaryError}
			<p role="alert">{summaryError}</p>
		{:else if summary}
			<p class="brief-text">{summary.text}</p>
			<p class="mono by">
				{#if liveJson}
					Résumé calculé localement depuis votre JSON (mode hors ligne).
				{:else if summary.by === 'ia'}
					Reformulé par une IA à partir de la fiche, sans chiffre ajouté
				{:else}
					Texte repris tel quel de la fiche Decathlon : la reformulation par IA n’a pas répondu.
				{/if}
			</p>
		{:else}
			<p class="mono">Le vendeur relit la fiche…</p>
		{/if}
		{#if gap}<p class="gap">{gap}</p>{/if}
	</section>

	<div class="modules {shape.name}">
		{#each shown as m, index (m.id)}
			<ProductModule id={m.id} {index} product={p} {model} {level} shapeName={shape.name} />
		{/each}
	</div>

	<details class="why">
		<summary class="mono">Pourquoi cette mise en page ?</summary>
		<p>{shape.why}</p>
		<h3 class="mono">Modules affichés, dans cet ordre ({shape.modules.length})</h3>
		<ol>{#each shape.modules as m (m.id)}<li><strong>{m.id}</strong> ← <code>{m.why}</code></li>{/each}</ol>
		<h3 class="mono">Modules écartés ({shape.omitted.length})</h3>
		<ul>{#each shape.omitted as m (m.id)}<li><strong>{m.id}</strong> : {m.why}</li>{/each}</ul>
		<p class="mono">Ajouter un fichier JSON Decathlon dans <code>src/data/decathlon/</code> — ou en déposer un sur <a href="/boutique">/boutique</a> — crée une nouvelle fiche sans une ligne de code.</p>
	</details>
</div>

<style>
	.product { max-width: 64rem; margin: 0 auto; padding: 2rem clamp(1rem, 4vw, 3rem) 4rem; display: flex; flex-direction: column; gap: 1.8rem; }
	.bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.7rem 1.2rem; border-bottom: var(--rule); padding-bottom: 0.7rem; }
	.kicker { color: var(--ink-soft); }
	.switch { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
	.switch-label { color: var(--ink-soft); font-size: 0.72rem; }
	.pill { border: var(--rule); padding: 0.25rem 0.6rem; text-decoration: none; font-size: 0.72rem; }
	.pill.active { background: var(--ink); color: var(--paper); }

	/* Chameleon hero: Atelier = dark blueprint workshop accented with the product swatch; Vestiaire = surface & contrast driven by colorHexa. */
	.hero { display: grid; gap: 1.5rem; padding: 1.4rem; transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease; }
	.atelier .hero { background: var(--ink); color: var(--paper); border: 2px solid var(--ink); box-shadow: inset 0 0 0 4px var(--ink), inset 0 0 0 6px var(--swatch, var(--brass)); }
	.atelier .hero .meta-line, .atelier .hero .rating, .atelier .hero .prev { color: #d5cfc3; }
	.atelier .hero .badge { color: var(--swatch, var(--brass)); border-color: var(--swatch, var(--brass)); }
	.atelier .hero .price { color: var(--swatch, var(--paper)); }
	.vestiaire .hero { background: var(--hero-bg); color: var(--hero-fg); border: 1px solid var(--hero-border); border-top: 6px solid var(--hero-border); }
	.vestiaire .hero .meta-line, .vestiaire .hero .rating, .vestiaire .hero .prev { color: var(--hero-soft); }
	.vestiaire .hero .badge { color: var(--hero-fg); border-color: var(--hero-border); }
	.vestiaire .hero .price { color: var(--hero-fg); }
	.vestiaire .hero .per-unit { border-color: var(--hero-border); color: var(--hero-fg); }
	.vestiaire .hero .soldout { color: var(--hero-fg); border: 1px dashed var(--hero-border); display: inline-block; padding: 0.15rem 0.5rem; margin-bottom: 0.3rem; }

	.badge { display: inline-block; border: 1px solid currentColor; padding: 0.15rem 0.5rem; font-size: 0.68rem; margin-bottom: 0.5rem; }
	.gallery { display: flex; flex-direction: column; gap: 0.5rem; }
	.stage { position: relative; width: 100%; max-width: 24rem; aspect-ratio: 1; background: #fff; border: 1px solid var(--hero-border, var(--ink)); overflow: hidden; }
	.main-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; opacity: 0; pointer-events: none; }
	.main-img.shown { opacity: 1; pointer-events: auto; }
	.thumbs { display: flex; flex-wrap: wrap; gap: 0.35rem; }
	.thumb { padding: 0; border: 1px solid var(--hero-border, var(--brass)); background: #fff; cursor: pointer; width: 3.2rem; height: 3.2rem; display: grid; place-items: center; }
	.thumb.on { outline: 3px solid var(--accent); outline-offset: 1px; }
	.thumb img { width: 100%; height: 100%; object-fit: contain; }

	h1 { font-size: clamp(1.8rem, 4.8vw, 2.9rem); font-weight: 400; margin: 0.25rem 0 0.6rem; line-height: 1.1; }
	.price-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem 0.9rem; margin-bottom: 0.35rem; }
	.price { font-size: 2.1rem; font-weight: 500; }
	.prev { font-size: 1.15rem; color: var(--ink-soft); }
	.per-unit { border: 1px solid var(--accent); padding: 0.15rem 0.5rem; font-size: 0.76rem; }
	.soldout { color: var(--vermilion); }
	.rating { font-size: 0.78rem; color: var(--ink-soft); }

	fieldset { border: 0; padding: 0; margin: 0.8rem 0 0; }
	legend { margin-bottom: 0.45rem; }
	.swatches { display: flex; flex-wrap: wrap; gap: 0.45rem; }
	.swatch-pill { position: relative; cursor: pointer; }
	.swatch-pill input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
	.swatch-chip { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 40px; padding: 0.25rem 0.6rem 0.25rem 0.35rem; border: 1px solid var(--hero-border); background: color-mix(in srgb, var(--hero-bg) 80%, var(--hero-fg) 6%); color: var(--hero-fg); }
	.swatch { display: block; width: 1.35rem; height: 1.35rem; background: var(--c); border: 1px solid color-mix(in srgb, var(--hero-fg) 45%, transparent); flex-shrink: 0; }
	.swatch-name { font-size: 0.72rem; }
	.swatch-pill input:checked + .swatch-chip { outline: 2px solid var(--hero-fg); outline-offset: 2px; font-weight: 600; }
	.swatch-pill input:focus-visible + .swatch-chip { outline: 3px solid var(--hero-fg); outline-offset: 3px; }

	/* Telemetry strip: workshop spec cells vs textile anatomy chips. */
	.telemetry { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 0.5rem; }
	.atelier .telemetry li { border: var(--rule); padding: 0.55rem 0.7rem; background: var(--paper); display: flex; flex-direction: column; gap: 0.15rem; }
	.vestiaire .telemetry { display: flex; flex-wrap: wrap; }
	.vestiaire .telemetry li { border: 1px solid var(--accent); padding: 0.35rem 0.7rem; display: inline-flex; gap: 0.45rem; align-items: baseline; background: var(--paper); }
	.telemetry .k { color: var(--ink-soft); font-size: 0.68rem; }
	.telemetry .v { font-weight: 500; font-size: 0.95rem; }

	.controls { display: flex; flex-wrap: wrap; gap: 1rem 2rem; align-items: end; border-block: var(--rule); padding: 1rem 0; }
	.choice { margin-right: 1rem; white-space: nowrap; min-height: 44px; display: inline-flex; align-items: center; gap: 0.35rem; }
	.choice input { accent-color: var(--vermilion); width: 1.1rem; height: 1.1rem; }
	.modes { display: flex; flex-wrap: wrap; gap: 0.5rem; }

	.brief { border-left: 4px solid var(--vermilion); padding: 0.2rem 0 0.2rem 1rem; }
	.vestiaire .brief { border-left-color: var(--accent); }
	.brief-text { font-size: 1.25rem; max-width: 48rem; margin: 0.4rem 0; }
	.by, .gap { color: var(--ink-soft); }
	.gap { font-style: italic; margin-top: 0.5rem; }

	.modules { display: grid; gap: 1.4rem; }
	.modules.atelier { grid-template-columns: 1fr; }

	.why { border: var(--rule); padding: 0.8rem 1rem; }
	.why summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
	.why h3 { margin-top: 1rem; }
	.why li { margin: 0.3rem 0; }
	code { font-family: var(--mono); font-size: 0.85em; overflow-wrap: anywhere; }

	@media (min-width: 761px) {
		.hero { grid-template-columns: 23rem 1fr; align-items: start; }
		.atelier .hero { grid-template-columns: 1fr 23rem; }
		.atelier .hero .gallery { order: 2; }
		.modules.atelier { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
	}

	/* Level 3 accessibility modes */
	.simple { font-size: 1.2rem; }
	.simple .hero { grid-template-columns: 1fr; }
	.airy { font-family: Verdana, Tahoma, system-ui, sans-serif; letter-spacing: 0.04em; word-spacing: 0.16em; line-height: 1.8; }
	.airy :global(h1), .airy :global(h2), .airy :global(h3) { font-family: inherit; }
	.contrast { --paper: #ffffff; --ink: #000000; --ink-soft: #000000; --vermilion: #b00000; --brass: #000000; --rule: 2px solid #000000; background: #fff; color: #000; }
	.contrast .hero { background: #fff; color: #000; box-shadow: none; border: 3px solid #000; }
	.contrast .hero .meta-line, .contrast .hero .rating, .contrast .hero .prev, .contrast .hero .badge { color: #000; border-color: #000; }
	.contrast .hero .price { color: #b00000; }
</style>
