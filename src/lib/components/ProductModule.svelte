<script lang="ts">
	import { passport } from '#lib/passport.svelte.ts';
	import { euros, sizeForHeight, type Level, type Model, type ModuleId, type Product } from '#lib/boutique.ts';

	let { id, product: p, model, level }: { id: ModuleId; product: Product; model: Model; level: Level } = $props();

	const TITLES: Record<ModuleId, string> = {
		promo: 'Prix du moment',
		lot: 'Le lot',
		taille: 'Trouver sa taille',
		pointure: 'Trouver sa pointure',
		limite: 'À respecter',
		reparer: 'Le faire durer, le réparer',
		entretien: 'Entretien',
		climat: 'Ce que coûte l’objet au climat',
		terrains: 'Sur quels terrains',
		technique: 'Fiche technique'
	};
	const title = $derived(id === 'technique' && level === 'debutant' ? 'Ce qu’il vous apporte' : TITLES[id]);
	const CLIMATE: Record<string, string> = { production: 'Fabrication', transport: 'Transport', use: 'Utilisation', endOfLife: 'Fin de vie' };
	const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

	let height = $state<number | null>(null);
	const bikeSize = $derived(height ? sizeForHeight(p, height) : null);
	let shoe = $state('');
	const sockSize = $derived(model.sizes.find((s) => s.fits.includes(shoe)));
	const climateSum = $derived(p.climate?.parts.reduce((t, x) => t + x.kg, 0) ?? 0);
	const shoeSizes = $derived([...new Set(p.models.flatMap((m) => m.sizes.flatMap((s) => s.fits)))]);
</script>

<section class="module" aria-labelledby="mod-{id}">
	<h2 id="mod-{id}">{title}</h2>

	{#if id === 'promo' && model.previousPrice}
		<p class="big"><s>{euros(model.previousPrice)}</s> {euros(model.price)}</p>
		{#if model.discountEnd}<p class="mono">jusqu'au {date(model.discountEnd)}</p>{/if}
	{:else if id === 'promo'}
		<p class="mono">Pas de remise sur ce coloris.</p>
	{:else if id === 'lot'}
		<p class="big">{euros(model.price / p.pack)} <span class="unit">la paire</span></p>
		<p class="mono">{p.pack} paires pour {euros(model.price)}</p>
	{:else if id === 'taille'}
		<label class="field">Votre taille, en cm <input type="number" inputmode="numeric" min="100" max="230" bind:value={height} oninput={() => passport.stamp('boutique')} /></label>
		<p aria-live="polite" class="answer">
			{#if height && bikeSize}Taille <strong>{bikeSize}</strong>{model.sizes.find((s) => s.label === bikeSize)?.available === false ? ' — épuisée' : ' — disponible'}{:else if height}Hors de la grille du fabricant : demandez conseil en magasin.{/if}
		</p>
		<table>
			<caption class="sr-only">Grille des tailles du fabricant</caption>
			<thead><tr><th scope="col">Taille</th><th scope="col">Votre taille</th></tr></thead>
			<tbody>{#each p.heightGuide as r (r.size)}<tr class:on={r.size === bikeSize}><th scope="row">{r.size}</th><td>{r.min} – {r.max} cm</td></tr>{/each}</tbody>
		</table>
		<p class="note">Entre deux tailles, le fabricant conseille la plus petite.</p>
	{:else if id === 'pointure'}
		<label class="field">Votre pointure
			<select bind:value={shoe} onchange={() => passport.stamp('boutique')}><option value="">—</option>{#each shoeSizes as s (s)}<option>{s}</option>{/each}</select>
		</label>
		<p aria-live="polite" class="answer">
			{#if sockSize}Prenez le <strong>{sockSize.label}</strong> — {sockSize.available ? 'disponible' : 'épuisé'} en {model.color}{/if}
		</p>
	{:else if id === 'limite'}
		<p class="warn">{p.restriction}</p>
	{:else if id === 'technique'}
		<dl class="benefits">{#each p.benefits as b (b.label)}<dt class="mono">{b.label}</dt><dd>{b.value}</dd>{/each}</dl>
		{#if level !== 'debutant'}
			{#each p.features as f (f.title)}
				<details open={level === 'expert'}><summary>{f.title.toLowerCase()}</summary><p class="pre">{f.text}</p></details>
			{/each}
			{#if level === 'expert' && p.labTests}<p class="pre note">{p.labTests}</p>{/if}
		{/if}
	{:else if id === 'reparer'}
		<p class="big">{p.guaranteeYears} ans <span class="unit">de garantie</span></p>
		{#if p.guaranteeText}<p>{p.guaranteeText}</p>{/if}
		<ul class="links">
			{#if model.spareParts}<li><a href="https://www.decathlon.fr/{model.spareParts}" rel="noopener" target="_blank">Pièces détachées de ce modèle ↗</a></li>{/if}
			{#if p.notice}<li><a href={p.notice} rel="noopener" target="_blank">Notice de montage et d'entretien ↗</a></li>{/if}
		</ul>
		{#if p.storage}<p class="pre note">{p.storage}</p>{/if}
	{:else if id === 'entretien'}
		<ul>{#each p.care as c (c)}<li>{c}</li>{/each}</ul>
	{:else if id === 'climat' && p.climate}
		<p class="big">{p.climate.total.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg <span class="unit">CO₂e{p.pack > 1 ? ` le lot de ${p.pack}` : ''}</span></p>
		<ul class="bars">
			{#each p.climate.parts as part (part.k)}
				<li style="--w: {(part.kg / p.climate.total) * 100}%"><span>{CLIMATE[part.k]}</span><span class="mono">{part.kg.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} kg</span></li>
			{/each}
		</ul>
		<p class="note">Valeurs fournies par Decathlon (climateImpactKgCO2e), affichées telles quelles.</p>
		{#if Math.abs(climateSum - p.climate.total) > 0.01}
			<p class="warn">Les étapes additionnées font {climateSum.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg, pas {p.climate.total.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg : la donnée source ne se recoupe pas, nous ne la corrigeons pas à sa place.</p>
		{/if}
	{:else if id === 'terrains'}
		<ul class="tags">{#each p.sports as s (s)}<li class="mono">{s}</li>{/each}</ul>
	{/if}
</section>

<style>
	.module { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.6rem; align-items: flex-start; }
	h2 { font-size: clamp(1.3rem, 3vw, 1.8rem); font-weight: 500; }
	.big { font-size: 1.8rem; }
	.unit, .note { color: var(--ink-soft); font-size: 1rem; }
	.note { font-style: italic; }
	s { color: var(--ink-soft); }
	.field { display: flex; flex-direction: column; gap: 0.3rem; }
	input, select { font: inherit; background: var(--paper); color: var(--ink); border: var(--rule); border-radius: 0; padding: 0.5em 0.75em; min-height: 44px; width: 12rem; }
	.answer { min-height: 1.6em; font-size: 1.2rem; }
	.answer strong { color: var(--vermilion); }
	table { border-collapse: collapse; }
	th, td { text-align: left; padding: 0.3rem 1.2rem 0.3rem 0; border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); }
	thead th { font-family: var(--mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; }
	tr.on { color: var(--vermilion); }
	.warn { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; font-size: 1.2rem; }
	.benefits { display: grid; grid-template-columns: minmax(8rem, 14rem) 1fr; gap: 0.4rem 1rem; margin: 0; }
	.benefits dd { margin: 0; }
	details { width: 100%; border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); }
	summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-variant: small-caps; font-size: 1.1rem; }
	.pre { white-space: pre-line; max-width: 44rem; }
	.links { padding-left: 1.2rem; }
	.bars { list-style: none; padding: 0; width: 100%; max-width: 32rem; }
	.bars li { display: flex; justify-content: space-between; padding: 0.3rem 0; position: relative; border-bottom: 1px solid var(--ink); }
	.bars li::after { content: ''; position: absolute; left: 0; bottom: -1px; height: 3px; width: var(--w); background: var(--vermilion); }
	.tags { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
	.tags li { border: var(--rule); padding: 0.2rem 0.6rem; }
	@media (max-width: 520px) { .benefits { grid-template-columns: 1fr; } }
</style>
