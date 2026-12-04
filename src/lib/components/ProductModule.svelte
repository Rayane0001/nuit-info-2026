<script lang="ts">
	import { passport } from '#lib/passport.svelte.ts';
	import { euros, sizeForHeight, type Level, type Model, type ModuleId, type Product } from '#lib/boutique.ts';

	let { id, index = 0, product: p, model, level, shapeName = 'vestiaire' }: { id: ModuleId; index?: number; product: Product; model: Model; level: Level; shapeName?: 'atelier' | 'vestiaire' } = $props();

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
	const title = $derived(
		id === 'technique' && level === 'debutant'
			? 'Ce qu’il vous apporte'
			: id === 'entretien' && level === 'debutant'
				? 'Comment en prendre soin'
				: TITLES[id]
	);
	const CLIMATE: Record<string, string> = { production: 'Fabrication', transport: 'Transport', use: 'Utilisation', endOfLife: 'Fin de vie' };
	const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

	let height = $state<number | null>(null);
	const bikeSize = $derived(height ? sizeForHeight(p, height) : null);
	const bikeWeight = $derived(bikeSize ? p.sizeWeights[bikeSize.toUpperCase()] ?? null : null);
	let loadKg = $state<number | null>(null);
	let shoe = $state('');
	const sockSize = $derived(model.sizes.find((s) => s.fits.includes(shoe)));
	const climateSum = $derived(p.climate?.parts.reduce((t, x) => t + x.kg, 0) ?? 0);
	const shoeSizes = $derived([...new Set(p.models.flatMap((m) => m.sizes.flatMap((s) => s.fits)))]);
	const wide = $derived(id === 'technique' || id === 'reparer' || id === 'climat');
</script>

<section class="module {shapeName}" class:wide aria-labelledby="mod-{id}">
	<header class="mod-head">
		{#if shapeName === 'atelier'}<span class="mono idx">{String(index + 1).padStart(2, '0')}</span>{/if}
		<h2 id="mod-{id}">{title}</h2>
	</header>

	{#if id === 'promo' && model.previousPrice}
		<p class="big"><s>{euros(model.previousPrice)}</s> {euros(model.price)}</p>
		<p class="mono">−{euros(model.previousPrice - model.price)}{model.discountEnd ? ` · jusqu'au ${date(model.discountEnd)}` : ''}</p>
	{:else if id === 'promo'}
		<p class="mono">Pas de remise sur ce coloris.</p>
	{:else if id === 'lot'}
		<p class="big">{euros(model.price / p.pack)} <span class="unit">la paire</span></p>
		<p class="mono">{p.pack} paires pour {euros(model.price)}</p>
	{:else if id === 'taille'}
		<label class="field">Votre taille, en cm <input type="number" inputmode="numeric" min="100" max="230" bind:value={height} oninput={() => passport.stamp('boutique')} /></label>
		<p aria-live="polite" class="answer">
			{#if height && bikeSize}Taille <strong>{bikeSize}</strong>{model.sizes.find((s) => s.label === bikeSize)?.available === false ? ' — épuisée' : ' — disponible'}{#if bikeWeight} <span class="mono">({bikeWeight})</span>{/if}{:else if height}Hors de la grille du fabricant : demandez conseil en magasin.{/if}
		</p>
		<table>
			<caption class="sr-only">Grille des tailles du fabricant</caption>
			<thead><tr><th scope="col">Taille</th><th scope="col">Votre taille</th>{#if Object.keys(p.sizeWeights).length}<th scope="col">Poids</th>{/if}</tr></thead>
			<tbody>{#each p.heightGuide as r (r.size)}<tr class:on={r.size === bikeSize}><th scope="row">{r.size}</th><td>{r.min} – {r.max} cm</td>{#if Object.keys(p.sizeWeights).length}<td class="mono">{p.sizeWeights[r.size.toUpperCase()] ?? '—'}</td>{/if}</tr>{/each}</tbody>
		</table>
		<p class="note">Entre deux tailles, le fabricant conseille la plus petite.</p>
	{:else if id === 'pointure'}
		<label class="field">Votre pointure
			<select bind:value={shoe} onchange={() => passport.stamp('boutique')}><option value="">—</option>{#each shoeSizes as s (s)}<option>{s}</option>{/each}</select>
		</label>
		<p aria-live="polite" class="answer">
			{#if sockSize}Prenez le <strong>{sockSize.label}</strong> — {sockSize.available ? 'disponible' : 'épuisé'} en {model.color}{/if}
		</p>
		<ul class="sizes" aria-label="Tailles disponibles en {model.color}">
			{#each model.sizes as s (s.label)}
				<li class="mono" class:on={sockSize?.label === s.label} class:off={!s.available}>{s.label}{s.available ? '' : ' (épuisé)'}</li>
			{/each}
		</ul>
	{:else if id === 'limite'}
		<p class="warn">{p.restriction}</p>
		{#if p.maxLoadKg}
			<label class="field">Vérifier votre charge (cycliste + sacoches, en kg) <input type="number" inputmode="numeric" min="20" max="200" placeholder="ex. 85" bind:value={loadKg} /></label>
			{#if loadKg}
				<p aria-live="polite" class="answer">
					{#if loadKg <= p.maxLoadKg}<strong>Compatible</strong> — reste {p.maxLoadKg - loadKg} kg de marge sous la limite de {p.maxLoadKg} kg.{:else}<strong>Au-dessus de la limite</strong> (+{loadKg - p.maxLoadKg} kg) : préférez un modèle à charge renforcée.{/if}
				</p>
			{/if}
		{/if}
	{:else if id === 'technique'}
		<dl class="benefits">{#each p.benefits as b (b.label)}<dt class="mono">{b.label}</dt><dd>{b.value}</dd>{/each}</dl>
		{#if level === 'expert' && p.specs.length}
			<div class="spec-box">
				<p class="mono sub-kicker">Spécifications structurées (JSON)</p>
				<dl class="spec-grid">{#each p.specs as s (s.label)}<dt class="mono">{s.label}</dt><dd>{s.value}</dd>{/each}</dl>
			</div>
		{/if}
		{#if level !== 'debutant'}
			{#each p.features as f (f.title)}
				<details open={level === 'expert'}><summary>{f.title.toLowerCase()}</summary><p class="pre">{f.text}</p></details>
			{/each}
			{#if level === 'expert' && p.labTests}
				<div class="lab">
					<p class="mono sub-kicker">Tests laboratoire & terrain</p>
					<p class="pre note">{p.labTests}</p>
				</div>
			{/if}
		{/if}
	{:else if id === 'reparer'}
		<p class="big">{p.guaranteeYears} ans <span class="unit">de garantie</span></p>
		{#if p.guaranteeText}<p>{p.guaranteeText}</p>{/if}
		<ul class="links">
			{#if model.spareParts}<li><a href="https://www.decathlon.fr/{model.spareParts}" rel="noopener" target="_blank">Pièces détachées de ce modèle ↗</a></li>{/if}
			{#if p.notice}<li><a href={p.notice} rel="noopener" target="_blank">Notice de montage et d'entretien ↗</a></li>{/if}
		</ul>
		{#if p.accessories.length}
			<div class="acc">
				<p class="mono sub-kicker">Livré avec & accessoires cités dans la fiche</p>
				{#each p.accessories as a (a.title)}
					<details>
						<summary>{a.title.toLowerCase()}</summary>
						<p class="pre">{a.text}</p>
						{#if a.ref}<p class="mono"><a href="https://www.decathlon.fr/search?Ntt={a.ref}" rel="noopener" target="_blank">Voir la référence {a.ref} sur Decathlon ↗</a></p>{/if}
					</details>
				{/each}
			</div>
		{/if}
		{#if p.storage}<p class="pre note">{p.storage}</p>{/if}
	{:else if id === 'entretien'}
		<ul>{#each p.care as c (c)}<li>{c}</li>{/each}</ul>
		{#if p.maintenance}<p class="pre note">{p.maintenance}</p>{/if}
	{:else if id === 'climat' && p.climate}
		<p class="big">{p.climate.total.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg <span class="unit">CO₂e{p.pack > 1 ? ` le lot de ${p.pack}` : ''}</span></p>
		<ul class="bars">
			{#each p.climate.parts as part (part.k)}
				<li style="--w: {Math.min(100, (part.kg / p.climate.total) * 100)}%"><span>{CLIMATE[part.k]}</span><span class="mono">{part.kg.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} kg</span></li>
			{/each}
		</ul>
		<p class="note">Valeurs fournies par Decathlon (climateImpactKgCO2e), affichées telles quelles.</p>
		{#if Math.abs(climateSum - p.climate.total) > 0.01}
			<p class="warn">Les étapes additionnées font {climateSum.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg, pas {p.climate.total.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg : la donnée source ne se recoupe pas, nous ne la corrigeons pas à sa place.</p>
		{/if}
	{:else if id === 'terrains'}
		<ul class="tags">{#each p.sports as s (s)}<li class="mono">{s}</li>{/each}</ul>
		{#if p.labTests && level !== 'debutant'}
			<p class="pre note">{p.labTests}</p>
		{/if}
	{/if}
</section>

<style>
	.module { border-top: var(--rule); padding-top: 1rem; display: flex; flex-direction: column; gap: 0.65rem; align-items: flex-start; min-width: 0; }
	.module.atelier { border: var(--rule); border-top: 3px solid var(--ink); padding: 1.15rem; background: color-mix(in srgb, var(--paper) 94%, var(--ink)); }
	.module.vestiaire { border-top: 2px solid var(--accent, var(--vermilion)); padding: 1.1rem 0 0.2rem; }
	.mod-head { display: flex; align-items: baseline; gap: 0.6rem; width: 100%; }
	.idx { color: var(--vermilion); border: 1px solid var(--vermilion); padding: 0.05rem 0.35rem; font-size: 0.72rem; }
	h2 { font-size: clamp(1.3rem, 3vw, 1.75rem); font-weight: 500; margin: 0; }
	.big { font-size: 1.8rem; }
	.unit, .note { color: var(--ink-soft); font-size: 0.98rem; }
	.note { font-style: italic; }
	s { color: var(--ink-soft); }
	.field { display: flex; flex-direction: column; gap: 0.3rem; }
	input, select { font: inherit; background: var(--paper); color: var(--ink); border: var(--rule); border-radius: 0; padding: 0.5em 0.75em; min-height: 44px; width: 12rem; }
	.answer { min-height: 1.5em; font-size: 1.12rem; }
	.answer strong { color: var(--vermilion); }
	table { border-collapse: collapse; width: 100%; max-width: 24rem; }
	th, td { text-align: left; padding: 0.32rem 0.9rem 0.32rem 0; border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); }
	thead th { font-family: var(--mono); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
	tr.on { color: var(--vermilion); font-weight: 600; }
	.warn { border-left: 3px solid var(--vermilion); padding-left: 0.75rem; font-size: 1.12rem; }
	.benefits { display: grid; grid-template-columns: minmax(8rem, 13rem) 1fr; gap: 0.45rem 1rem; margin: 0; width: 100%; }
	.benefits dd, .spec-grid dd { margin: 0; }
	.spec-box, .acc, .lab { width: 100%; border-top: 1px dashed var(--brass); padding-top: 0.7rem; display: flex; flex-direction: column; gap: 0.45rem; }
	.sub-kicker { color: var(--ink-soft); font-size: 0.72rem; }
	.spec-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.35rem 1rem; margin: 0; }
	.spec-grid dt { color: var(--ink-soft); font-size: 0.72rem; }
	details { width: 100%; border-bottom: 1px solid color-mix(in srgb, var(--brass) 55%, transparent); }
	summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-variant: small-caps; font-size: 1.08rem; }
	.pre { white-space: pre-line; max-width: 46rem; }
	.links { padding-left: 1.2rem; }
	.bars { list-style: none; padding: 0; width: 100%; max-width: 34rem; }
	.bars li { display: flex; justify-content: space-between; padding: 0.3rem 0; position: relative; border-bottom: 1px solid var(--ink); }
	.bars li::after { content: ''; position: absolute; left: 0; bottom: -1px; height: 3px; width: var(--w); background: var(--vermilion); }
	.tags, .sizes { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
	.tags li, .sizes li { border: var(--rule); padding: 0.2rem 0.6rem; font-size: 0.78rem; }
	.sizes li.on { background: var(--vermilion); color: var(--paper); border-color: var(--vermilion); }
	.sizes li.off { opacity: 0.45; text-decoration: line-through; }
	@media (min-width: 761px) {
		.module.atelier.wide { grid-column: 1 / -1; }
	}
	@media (max-width: 520px) { .benefits { grid-template-columns: 1fr; } }
</style>
