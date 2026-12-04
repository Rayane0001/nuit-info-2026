/** The museum shop: one Decathlon JSON in, one page shape out. Every figure shown comes from the JSON. */

type Sku = { size: string; availability: boolean; price: number; previousPrice?: number; discountEndDate?: string; sizeGroups?: { label: string; sizeGroupItems: { label: string }[] }[] };
type RawModel = { modelId: string; webLabel: string; colors: { colorLabel: string; colorHexa: string }[]; medias: { images: { product: { url: string }[] } }; skus: Sku[]; sparePartsUrl?: string };
export type Raw = {
	webLabel: string;
	brandLabel?: string | null;
	natureLabel: string;
	parentProductNatureLabel: string;
	catchline: string;
	designedFor: string;
	communicationWeight: string;
	guarantee: string;
	reviews: { notation: number; count: number };
	models: RawModel[];
	productBenefits: { productBenefitLabel: string; productBenefitValue: string }[];
	functionalities: { functionalityTitle: string; functionalityValue: string }[];
	structurationValues: { structurationTypeLabel: string; structurationValueLabel: string }[];
	sportDisciplines?: { name: string }[];
	careInstructions?: { name: string }[];
	careSymbols?: { careSymbolLabel: string }[];
	maintenanceAdv?: string | null;
	storageAdv?: string | null;
	usageRestriction?: string | null;
	labTests?: string | null;
	notice?: string | null;
	climateImpactKgCO2e?: Record<'production' | 'transport' | 'use' | 'endOfLife' | 'total', string> | null;
};

export type Level = 'debutant' | 'pratiquant' | 'expert';
export const LEVELS: Record<Level, string> = { debutant: 'Je débute', pratiquant: 'Je pratique', expert: 'Je maîtrise' };

export type Model = {
	id: string;
	label: string;
	color: string;
	hexa: string;
	image: string;
	images: string[];
	price: number;
	previousPrice: number | null;
	discountEnd: string | null;
	spareParts: string | null;
	sizes: { label: string; available: boolean; fits: string[] }[];
};
export type Spec = { label: string; value: string };
export type Accessory = { title: string; text: string; ref: string | null };
export type Product = ReturnType<typeof normalize>;

const kg = (s: string) => Number(s.replace(',', '.').replace(/[^\d.]/g, ''));
const nonEmpty = (s?: string | null) => (s?.trim() ? s.trim() : null);

/** Filters out Decathlon's « non concerné » placeholders and deduplicates structuration specs. */
function cleanSpecs(values: Raw['structurationValues']): Spec[] {
	const grouped = new Map<string, string[]>();
	for (const { structurationTypeLabel: rawK, structurationValueLabel: rawV } of values) {
		const k = rawK.trim();
		const v = rawV.trim();
		if (!k || !v || /^non concerné$/i.test(v)) continue;
		const list = grouped.get(k) ?? [];
		if (!list.includes(v)) list.push(v);
		grouped.set(k, list);
	}
	return [...grouped.entries()].map(([label, list]) => ({ label, value: list.join(', ') }));
}

/** Extracts box contents, mounting points and referenced Decathlon accessories straight from functionalities. */
function extractAccessories(features: Raw['functionalities']): Accessory[] {
	return features
		.filter((f) => /livré avec|accessoire|sacoche|pédales automatiques|protection du cadre/i.test(`${f.functionalityTitle} ${f.functionalityValue}`))
		.map((f) => ({
			title: f.functionalityTitle.trim(),
			text: f.functionalityValue.trim(),
			ref: f.functionalityValue.match(/\b(\d{7})\b/)?.[1] ?? null
		}));
}

export function normalize(raw: Raw, slug: string) {
	if (!raw.webLabel || !raw.models?.length) throw new Error(`Produit « ${slug} » : webLabel ou models manquant.`);
	const structValues = raw.structurationValues ?? [];
	const featuresRaw = raw.functionalities ?? [];
	const benefitsRaw = raw.productBenefits ?? [];
	const struct = (type: string) => structValues.filter((v) => v.structurationTypeLabel === type).map((v) => v.structurationValueLabel);
	const [years, ...guaranteeText] = (raw.guarantee ?? '').split('\n');
	const climate = raw.climateImpactKgCO2e;
	const models: Model[] = raw.models.map((m) => {
		const sku = m.skus.find((s) => s.availability) ?? m.skus[0];
		const images = (m.medias?.images?.product ?? []).map((img) => img.url).filter(Boolean).slice(0, 6);
		const color = m.colors?.[0] ?? { colorLabel: 'Unique', colorHexa: '#141413' };
		return {
			id: m.modelId,
			label: m.webLabel.trim(),
			color: color.colorLabel,
			hexa: color.colorHexa,
			image: images[0] ?? '',
			images,
			price: Math.min(...m.skus.map((s) => s.price)),
			previousPrice: sku.previousPrice ?? null,
			discountEnd: sku.discountEndDate ?? null,
			spareParts: m.sparePartsUrl ?? null,
			sizes: m.skus.map((s) => ({ label: s.size, available: s.availability, fits: s.sizeGroups?.find((g) => g.label === 'taille de chaussure')?.sizeGroupItems.map((i) => i.label) ?? [] }))
		};
	});
	const sizeWeights = Object.fromEntries(
		featuresRaw
			.flatMap((f) => [...f.functionalityValue.matchAll(/^(XS|S|M|L|XL|XXL)\s*:\s*(\d+[.,]\d+\s*kg)/gim)])
			.map(([, size, weight]) => [size.toUpperCase(), weight.replace(/kg/i, 'kg')])
	);
	const loadMatch = (struct('charge maximale')[0] ?? raw.usageRestriction ?? '').match(/(\d+)\s*kg/i);
	return {
		slug,
		label: raw.webLabel.trim(),
		brand: nonEmpty(raw.brandLabel),
		nature: raw.natureLabel ?? '',
		family: raw.parentProductNatureLabel ?? 'AUTRE',
		catchline: (raw.catchline ?? '').trim(),
		designedFor: (raw.designedFor ?? '').trim().replace(/\b[A-Z]+\b/g, (w) => SHOUTED_LEVELS[w] ?? w),
		levels: struct('niveau de pratique'),
		pack: Number(struct('conditionnement').join(' ').match(/lot de (\d+)/)?.[1] ?? 1),
		sports: (raw.sportDisciplines ?? []).map((s) => s.name),
		rating: { note: raw.reviews?.notation ?? 0, count: raw.reviews?.count ?? 0 },
		weightKg: kg(raw.communicationWeight ?? '0'),
		maxLoadKg: loadMatch ? Number(loadMatch[1]) : null,
		sizeWeights,
		specs: cleanSpecs(structValues),
		accessories: extractAccessories(featuresRaw),
		guaranteeYears: Number(years) || 0,
		guaranteeText: nonEmpty(guaranteeText.join(' ')),
		models,
		heightGuide: featuresRaw
			.flatMap((f) => [...f.functionalityValue.matchAll(/^(\w+) : (\d+) - (\d+) cm$/gm)])
			.map(([, size, min, max]) => ({ size, min: Number(min), max: Number(max) })),
		benefits: benefitsRaw.map((b) => ({ label: b.productBenefitLabel, value: b.productBenefitValue })),
		features: featuresRaw.map((f) => ({ title: f.functionalityTitle, text: f.functionalityValue.trim() })),
		care: [...(raw.careInstructions ?? []).map((c) => c.name), ...(raw.careSymbols ?? []).map((c) => c.careSymbolLabel)],
		maintenance: nonEmpty(raw.maintenanceAdv),
		storage: nonEmpty(raw.storageAdv),
		restriction: nonEmpty(raw.usageRestriction),
		labTests: nonEmpty(raw.labTests),
		notice: nonEmpty(raw.notice),
		climate: climate
			? { total: Number(climate.total), parts: (['production', 'transport', 'use', 'endOfLife'] as const).map((k) => ({ k, kg: Number(climate[k]) })) }
			: null
	};
}

export type ModuleId = 'promo' | 'lot' | 'taille' | 'pointure' | 'limite' | 'reparer' | 'entretien' | 'climat' | 'terrains' | 'technique';
export type Module = { id: ModuleId; why: string };
export type Shape = { name: 'atelier' | 'vestiaire'; why: string; modules: Module[]; omitted: Module[] };

/** The page shape, computed from the data alone: each module says which field made it appear, or why it is absent. */
export function layout(p: Product): Shape {
	const atelier = p.family === 'MATERIEL' || p.weightKg >= 5;
	const promo = p.models.find((m) => m.previousPrice);
	const shoe = p.models.some((m) => m.sizes.some((s) => s.fits.length));
	const candidates: [ModuleId, string | null][] = [
		['promo', promo ? `previousPrice ${promo.previousPrice} € → price ${promo.price} €` : null],
		['lot', p.pack > 1 ? `conditionnement = « lot de ${p.pack} »` : null],
		['taille', p.heightGuide.length ? `functionalities : ${p.heightGuide.length} tailles avec une plage en cm` : null],
		['pointure', shoe ? 'sizeGroups = « taille de chaussure »' : null],
		['limite', p.restriction ? `usageRestriction = « ${p.restriction} »` : null],
		['reparer', p.guaranteeYears >= 2 ? `guarantee = ${p.guaranteeYears} ans${p.guaranteeText ? ` (« ${p.guaranteeText} »)` : ''}` : null],
		['entretien', p.care.length ? `careInstructions + careSymbols : ${p.care.length} consignes` : null],
		['climat', p.climate ? `climateImpactKgCO2e.total = ${p.climate.total.toFixed(2)} kg` : null],
		['terrains', p.sports.length > 2 ? `sportDisciplines : ${p.sports.length} disciplines` : null],
		['technique', p.features.length > 3 ? `functionalities : ${p.features.length} fiches techniques` : null]
	];
	const absent: Record<ModuleId, string> = {
		promo: 'aucun previousPrice : pas de prix barré',
		lot: 'vendu à l’unité',
		taille: 'aucune plage de taille en cm dans les données',
		pointure: 'pas de grille de pointures',
		limite: 'aucune restriction d’usage',
		reparer: 'guarantee = 1 an ou moins : pas de module réparation',
		entretien: 'aucune consigne d’entretien',
		climat: 'climateImpactKgCO2e absent : aucun bilan carbone affiché, aucun chiffre inventé',
		terrains: 'peu de disciplines : pas de carte des terrains',
		technique: 'peu de fiches techniques : les bénéfices suffisent'
	};
	// The workshop leads with what keeps the object alive; the locker room with what you pick in a second.
	const order: ModuleId[] = atelier
		? ['promo', 'taille', 'limite', 'technique', 'reparer', 'entretien', 'climat', 'terrains', 'lot', 'pointure']
		: ['lot', 'pointure', 'promo', 'terrains', 'climat', 'entretien', 'reparer', 'taille', 'limite', 'technique'];
	const byId = new Map(candidates);
	return {
		name: atelier ? 'atelier' : 'vestiaire',
		why: `parentProductNatureLabel = ${p.family}, ${p.weightKg.toLocaleString('fr-FR')} kg → fiche ${atelier ? 'd’atelier' : 'de vestiaire'}`,
		modules: order.filter((id) => byId.get(id)).map((id) => ({ id, why: byId.get(id)! })),
		omitted: order.filter((id) => !byId.get(id)).map((id) => ({ id, why: absent[id] }))
	};
}

/** Size from height, inclusive ranges; between two sizes the data advises the smaller one. */
export const sizeForHeight = (p: Product, cm: number) => p.heightGuide.find((r) => cm >= r.min && cm <= r.max)?.size ?? null;

/** Does the product's own « niveau de pratique » fit the visitor? null when the data says nothing or « tous niveaux ». */
export function levelGap(p: Product, level: Level): string | null {
	if (!p.levels.length || p.levels.includes('tous niveaux')) return null;
	const rank = { débutant: 0, intermédiaire: 1, confirmé: 2, expert: 2 } as Record<string, number>;
	const product = Math.min(...p.levels.map((l) => rank[l] ?? 1));
	const visitor = { debutant: 0, pratiquant: 1, expert: 2 }[level];
	if (visitor === product) return null;
	return visitor < product ? `Pensé pour un niveau ${p.levels.join(', ')} : prenez le temps de lire les fiches avant de vous lancer.` : `Pensé pour un niveau ${p.levels.join(', ')} : il vous suivra sans vous limiter pour démarrer.`;
}

/** Deterministic summary per level, from the product's own sentences: the fallback when the AI is unavailable. */
/** Decathlon writes the practice level in capitals (« joueur DEBUTANT »), which shouts in a sentence. */
const SHOUTED_LEVELS: Record<string, string> = { DEBUTANT: 'débutant', DEBUTANTS: 'débutants', CONFIRME: 'confirmé', CONFIRMES: 'confirmés', EXPERT: 'expert', EXPERTS: 'experts' };

export function brief(p: Product, level: Level): string {
	// Decathlon's « designed for » often continues « Conçu pour : … » in lower case.
	if (level === 'debutant') return `${/^\p{Ll}/u.test(p.designedFor) ? `Conçu pour ${p.designedFor}` : p.designedFor} ${p.benefits.map((b) => b.value).slice(0, 2).join(' ')}`;
	if (level === 'expert') return p.benefits.map((b) => `${b.label} : ${b.value}`).join(' · ');
	return p.catchline.replace(/\s*\n\s*/g, ' ');
}

/** Numbers the AI may use: only those already in the product's text. */
export function inventedNumbers(text: string, source: string): string[] {
	const known = new Set(source.match(/\d+(?:[.,]\d+)?/g) ?? []);
	return (text.match(/\d+(?:[.,]\d+)?/g) ?? []).filter((n) => !known.has(n));
}

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const euros = (n: number) => eur.format(n);
/** Decathlon's CDN resizes on request: 1.6 MB originals become ~25 kB. */
export const picture = (url: string, width = 640) => `${url}?format=auto&quality=70&f=${width}x0`;

export type SwatchTheme = {
	tone: 'light' | 'dark' | 'color';
	swatch: string;
	surface: string;
	ink: string;
	inkSoft: string;
	accent: string;
	border: string;
};

/** Derives an accessible same-hue palette from a Decathlon colorHexa — white stays crisp white, black turns charcoal, colours keep their hue. */
export function colorTheme(hexa: string): SwatchTheme {
	const clean = /^#[0-9a-f]{6}$/i.test(hexa) ? hexa : '#141413';
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
	const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
	const chroma = Math.max(r, g, b) - Math.min(r, g, b);
	if (lum >= 0.82 && chroma < 0.12) {
		// Pure/off-white swatch: crisp white card with neutral graphite border (never red).
		return { tone: 'light', swatch: clean, surface: clean, ink: '#141413', inkSoft: '#52524e', accent: '#4a4d54', border: '#c9ccd1' };
	}
	if (lum <= 0.12 && chroma < 0.12) {
		// Black / smoky dark swatch: dark hero surface using the real swatch colour.
		const surface = lum < 0.01 ? '#181818' : clean;
		return { tone: 'dark', swatch: clean, surface, ink: '#f5f0e6', inkSoft: '#c9c4b9', accent: '#141413', border: '#6e6c68' };
	}
	// Chromatic or mid-tone swatch: keep the exact hue, darkened where needed for AA text contrast.
	const accent = lum > 0.35 ? `color-mix(in srgb, ${clean} 45%, #141413)` : clean;
	return { tone: 'color', swatch: clean, surface: `color-mix(in srgb, ${clean} 18%, #ffffff)`, ink: '#141413', inkSoft: '#45433e', accent, border: clean };
}
