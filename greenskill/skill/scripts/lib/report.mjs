import { readFileSync, writeFileSync } from 'node:fs';
import { formulas } from './energy.mjs';

const labels = {
  fr: {
    title: 'Rapport GreenSkill', summary: 'Résumé', findings: 'Constats par ressource et gravité',
    benchmarks: 'Comparatifs', energy: 'Énergie et émissions', self: 'Coût de l’analyse',
    reproduction: 'Reproduction', environment: 'Environnement', resource: 'Ressource', root: 'Racine', selfReportedScope: 'Temps écoulé du lancement à la sortie. Le processus fournit son temps CPU et son pic RSS après sérialisation du résultat.', sampler: 'Collecteur', scope: 'Périmètre',
    moduleScope: 'Temps écoulé du lancement à la sortie. CPU et pic RSS sur la durée du processus enfant.',
    commandScope: 'Le temps écoulé inclut le démarrage et le collecteur. Le système mesure le CPU et le RSS de la commande.',
    severity: 'Gravité', location: 'Emplacement', rule: 'Règle', message: 'Constat', fix: 'Correction',
    cpuResolution: 'Résolution CPU', cpuResolutionNote: (ms) => `résolution CPU : ${ms} ms — une valeur 0 signifie < ${ms} ms, le gain réel n’est pas « −100 % »`, belowResolution: '< résolution',
    metric: 'Mesure', before: 'Avant', after: 'Après', gain: 'Gain (%)', verdict: 'Verdict',
    equivalent: 'Sorties équivalentes', method: 'Règle de décision', files: 'Fichiers analysés',
    skipped: 'Fichiers ignorés', count: 'Constats', suppressed: 'Constats masqués', duration: 'Durée (ms)',
    bytes: 'Octets lus', output: 'Octets produits', tokens: 'Jetons estimés si affiché', yes: 'Oui', no: 'Non',
    none: 'Aucune donnée', name: 'Comparatif', step: 'Étape', argv: 'Arguments (JSON)', cwd: 'Répertoire',
    value: 'Valeur', category: 'Catégorie', status: 'Statut', quantity: 'Grandeur', factor: 'Facteur',
    source: 'Source', date: 'Date de consultation', runs: 'Échantillons', warmup: 'Échauffements',
    unavailable: 'Indisponible', wallMs: 'Temps écoulé (ms)', cpuMs: 'Temps CPU (ms)',
    maxRssKb: 'Pic RSS (Kio)', high: 'Élevée', medium: 'Moyenne', low: 'Faible',
    improved: 'Amélioration', 'insufficient-samples': 'Échantillons insuffisants', unchanged: 'Écart non démontré', 'within-resolution': 'Écart sous la résolution du compteur', 'trade-off': 'Compromis',
    tradeOffs: 'Compromis', primary: 'Mesure principale', tolerance: 'Tolérance secondaire (%)',
    deltaAbs: 'Hausse absolue', deltaPct: 'Hausse (%)', scaled: 'Projection pour 1 000 000 d’exécutions',
    energyScope: 'Estimation pour un processus sur un seul vCPU, calculée à partir des médianes de temps CPU et de temps écoulé.', 'no-gain': 'Gain non démontré', regressed: 'Régression',
    'not-equivalent': 'Sorties différentes', build: 'Compilation', input: 'Commande de mesure',
    rssNote: 'Chaque cellule affiche la médiane [Q1–Q3], puis l’écart interquartile (IQR).'
  },
  en: {
    title: 'GreenSkill report', summary: 'Summary', findings: 'Findings by resource and severity',
    benchmarks: 'Benchmarks', energy: 'Energy and emissions', self: 'Analysis self-cost',
    reproduction: 'Reproduction', environment: 'Environment', resource: 'Resource', root: 'Root', selfReportedScope: 'Wall time covers parent spawn to exit. The module runner reports CPU time and peak RSS after result serialization.', sampler: 'Sampler', scope: 'Scope',
    moduleScope: 'Wall time covers parent spawn to exit. CPU time and peak RSS cover the child process lifetime.',
    commandScope: 'Wall time includes process startup and sampler overhead. The OS measures command CPU and RSS.',
    severity: 'Severity', location: 'Location', rule: 'Rule', message: 'Finding', fix: 'Fix',
    cpuResolution: 'CPU resolution', cpuResolutionNote: (ms) => `CPU resolution: ${ms} ms — a value of 0 means < ${ms} ms, the real gain is not “−100 %”`, belowResolution: '< resolution',
    metric: 'Metric', before: 'Before', after: 'After', gain: 'Gain (%)', verdict: 'Verdict',
    equivalent: 'Equivalent outputs', method: 'Decision rule', files: 'Scanned files',
    skipped: 'Skipped files', count: 'Findings', suppressed: 'Suppressed findings', duration: 'Duration (ms)',
    bytes: 'Bytes read', output: 'Output bytes', tokens: 'Estimated tokens if printed', yes: 'Yes', no: 'No',
    none: 'No data', name: 'Benchmark', step: 'Step', argv: 'Arguments (JSON)', cwd: 'Directory',
    value: 'Value', category: 'Category', status: 'Status', quantity: 'Quantity', factor: 'Factor',
    source: 'Source', date: 'Retrieval date', runs: 'Samples', warmup: 'Warmups',
    unavailable: 'Unavailable', wallMs: 'Elapsed time (ms)', cpuMs: 'CPU time (ms)',
    maxRssKb: 'Peak RSS (KiB)', high: 'High', medium: 'Medium', low: 'Low',
    improved: 'Improved', 'insufficient-samples': 'Insufficient samples', unchanged: 'No demonstrated change', 'within-resolution': 'Difference within counter resolution', 'trade-off': 'Trade-off',
    tradeOffs: 'Trade-offs', primary: 'Primary metric', tolerance: 'Secondary tolerance (%)',
    deltaAbs: 'Absolute increase', deltaPct: 'Increase (%)', scaled: 'Scaled to 1,000,000 runs',
    energyScope: 'Estimate for one process on a single vCPU, using median CPU and elapsed times.', 'no-gain': 'No demonstrated gain', regressed: 'Regressed',
    'not-equivalent': 'Different outputs', build: 'Build', input: 'Measurement command',
    rssNote: 'Each cell shows median [Q1–Q3] followed by the interquartile range (IQR).'
  }
};
// Samplers whose CPU counter is quantized; a 0 ms median only means "below one tick".
const cpuResolutionMs = { 'GNU time': 10 };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function sections(scan, benches, lang, invocation) {
  const t = labels[lang];
  const format = new Intl.NumberFormat(lang, { maximumSignificantDigits: 6 });
  const val = (value) => typeof value === 'number' ? format.format(value) : value ?? '—';
  const spread = (s) => s?.n ? `${val(s.median)} [${val(s.p25)}–${val(s.p75)}] (IQR ${val(s.iqr)}, n=${s.n})` : t.unavailable;
  const table = (headers, rows, caption) => ({ headers, rows, caption });
  const pairs = (rows, caption) => table([t.metric, t.value], rows, caption);
  const title = (bench, index) => bench.name ?? `${t.name} ${index + 1}`;
  const severityRank = { high: 0, medium: 1, low: 2 };
  const findings = scan.findings.flatMap((f) => (f.resources.length ? f.resources : ['—']).map((resource) => ({
    ...f, resource
  }))).sort((a, b) => a.resource.localeCompare(b.resource) || severityRank[a.severity] - severityRank[b.severity]
    || a.file.localeCompare(b.file) || a.line - b.line);
  const gain = (b, m) => {
    const resolution = m === 'cpuMs' && cpuResolutionMs[b.sampler];
    const before = b.metrics.before[m]?.median;
    const after = b.metrics.after[m]?.median;
    if (!resolution || !(after < resolution)) return val(b.gainPct[m]);
    if (!(before >= resolution)) return t.belowResolution;
    return `≥ ${val(Math.floor(100 * (before - resolution) / before))}`;
  };
  const benchmarkTables = benches.flatMap((b, i) => [
    pairs([...(cpuResolutionMs[b.sampler] ? [[t.cpuResolution, t.cpuResolutionNote(cpuResolutionMs[b.sampler])]] : []),[t.verdict, t[b.verdict] ?? b.verdict], [t.equivalent, b.equivalent ? t.yes : t.no],
      [t.primary, t[b.primary] ?? b.primary], [t.tolerance, b.tolerancePct], [t.method, b.significance?.method], ['Source CPU / RSS', b.source], [t.scope, b.source === 'self-reported' ? t.selfReportedScope : t[`${b.mode}Scope`] ?? b.scope], [t.runs, b.runs], [t.warmup, b.warmup]], title(b, i)),
    table([t.metric, t.before, t.after, t.gain, 'p', t.verdict, t.category],
      ['wallMs', 'cpuMs', 'maxRssKb'].map((m) =>
        [t[m], spread(b.metrics.before[m]), spread(b.metrics.after[m]), gain(b, m), val(b.significance?.tests?.[m]?.pValue),
          b.unavailable?.[m] ?? t[b.perMetric?.[m] ?? b.significance?.metrics?.[m]] ?? t.unavailable,
          b.metrics.before[m]?.n && b.metrics.after[m]?.n ? 'measured resource' : 'unavailable']), title(b, i)),
    ...(b.tradeOffs?.length ? [table([t.metric, t.deltaAbs, t.deltaPct],
      b.tradeOffs.map(({ metric, deltaAbs, deltaPct, unit }) =>
        [t[metric] ?? metric, `${val(deltaAbs)} ${unit}`, val(deltaPct)]), `${t.tradeOffs} — ${title(b, i)}`)] : [])
  ]);
  const energyTables = benches.map((b, i) => table([t.step, t.quantity, t.category, t.status, t.value],
    ['before', 'after'].flatMap((side) => {
      const energy = b.energy?.[side];
      const row = (item, unit, step = t[side]) => [step, item?.unit ?? unit, item?.category ?? 'unavailable',
        item?.status ?? t.unavailable, item?.value == null ? '—' : val(item.value)];
      return [row(energy?.rapl, 'J'), row(energy?.kWh, 'kWh'), row(energy?.emissionsG ?? energy?.co2eG, 'gCO2e'),
        ...(energy?.per1MRuns ? [row(energy.per1MRuns.kWh, 'kWh', `${t[side]} · ${t.scaled}`),
          row(energy.per1MRuns.emissionsG, 'gCO2e', `${t[side]} · ${t.scaled}`)] : [])];
    }), title(b, i)));
  const factorTables = benches.flatMap((b, i) => {
    const energy = b.energy?.before;
    if (!energy?.factors) return [];
    return [table([t.factor, t.value, t.source, t.date],
      Object.entries(energy.factors).map(([name, f]) => {
        const value = typeof f.value === 'object' && f.value !== null
          ? `${val(f.value.min)}–${val(f.value.max)}` : val(f.value);
        return [name === 'gridIntensity' && energy.region ? `${name} (${energy.region})` : name,
          f.value == null ? '—' : `${value} ${f.unit}`, [f.source, f.methodology, f.note].filter(Boolean).join(' · '),
          f.retrievedAt];
      }), title(b, i))];
  });
  const reproduction = benches.map((b, i) => table([t.step, t.cwd, t.argv],
    (b.commands?.reproduce ? [[t.input, b.commands.invokedFrom ?? b.commands.cwd, b.commands.reproduce]] : [
      ...(b.commands?.build ?? []).map((argv) => [t.build, b.commands.cwd, argv]),
      [t.before, b.commands?.cwd, b.commands?.before], [t.after, b.commands?.cwd, b.commands?.after]
    ]).map(([step, cwd, argv]) => [step, cwd, JSON.stringify(argv)]), title(b, i)));
  if (invocation) reproduction.push(table([t.step, t.cwd, t.argv], [[t.title, invocation.cwd, JSON.stringify(invocation.argv)]]));
  return [
    { heading: t.summary, tables: [pairs([[t.files, scan.files?.scanned], [t.skipped, scan.files?.skipped?.length],
      [t.count, scan.findings.length], [t.suppressed, scan.suppressed], [t.duration, val(scan.durationMs)]])] },
    { heading: t.findings, tables: [table([t.resource, t.severity, t.location, t.rule, t.message, t.fix],
      findings.map((f) => [f.resource, t[f.severity] ?? f.severity, `${f.file}:${f.line}`, f.rule, f.message, f.fix]))] },
    { heading: t.benchmarks, text: [t.rssNote], tables: benchmarkTables },
    { heading: t.energy, text: [t.energyScope, ...new Set(benches.length ? benches.flatMap((b) =>
      Object.values(b.energy?.before?.formulas ?? formulas)) : Object.values(formulas))], tables: [...energyTables, ...factorTables] },
    { heading: t.self, tables: [pairs([[t.bytes, scan.selfCost?.bytesRead], [t.output, scan.selfCost?.outputBytes],
      [t.tokens, scan.selfCost?.estTokensIfPrinted], [t.duration, val(scan.durationMs)]])] },
    { heading: t.reproduction, tables: reproduction },
    { heading: t.environment, tables: [pairs([[t.root, scan.root], ['GreenSkill', scan.tool?.version]]),
      ...benches.map((b, i) => pairs([...Object.entries(b.env ?? {}), [t.sampler, b.sampler]], title(b, i)))] }
  ];
}

const css = `
:root { color-scheme: light; color: #17241f; background: #f3f6f3; font: 1rem/1.5 system-ui, sans-serif; }
body { margin: 0 auto; max-width: 76rem; padding: 1.5rem; }
h1 { margin: 0; border-top: 0.4rem solid #216448; padding-top: 1rem; }
section { margin-block: 2rem; }
.scroll { overflow-x: auto; margin-block: 1rem; }
.scroll:focus-visible { outline: 3px solid #216448; outline-offset: 3px; }
table { width: 100%; border-collapse: collapse; background: #fff; }
th, td { padding: .6rem; text-align: left; vertical-align: top; border: 1px solid #aebeb5; overflow-wrap: anywhere; }
thead { background: #dcece2; }
caption { text-align: left; font-weight: 700; padding-bottom: .35rem; }
@media print { :root, table, thead { background: white; color: black; } body { padding: 0; } h2 { break-after: avoid; } tr { break-inside: avoid; } .scroll { overflow: visible; } }
`;

function html(lang, data) {
  const e = escapeHtml;
  const t = labels[lang];
  const renderTable = ({ headers, rows, caption }, heading) => {
    if (!rows.length) return `<p>${e(t.none)}</p>`;
    return `<div class="scroll" tabindex="0" role="region" aria-label="${e(caption ?? heading)}"><table>` +
      (caption ? `<caption>${e(caption)}</caption>` : '') +
      `<thead><tr>${headers.map((header) => `<th scope="col">${e(header)}</th>`).join('')}</tr></thead><tbody>` +
      rows.map(([first, ...rest]) => `<tr><th scope="row">${e(first ?? '—')}</th>${rest.map((cell) =>
        `<td>${e(cell ?? '—')}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
  };
  return `<!doctype html>
<html lang="${e(lang)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.title)}</title><style>${css}</style><main><h1>${e(t.title)}</h1>
${data.map(({ heading, text = [], tables }) => `<section><h2>${e(heading)}</h2>
${text.map((line) => `<p>${e(line)}</p>`).join('')}
${tables.length ? tables.map((entry) => renderTable(entry, heading)).join('\n') : `<p>${e(t.none)}</p>`}</section>`).join('\n')}
</main></html>\n`;
}

function markdown(lang, data) {
  const t = labels[lang];
  const cell = (value) => escapeHtml(value ?? '—').replaceAll('\\', '\\\\')
    .replaceAll('|', '&#124;').replaceAll('!', '&#33;').replaceAll('[', '&#91;').replaceAll(']', '&#93;')
    .replaceAll('~', '&#126;').replaceAll('=', '&#61;').replaceAll('*', '&#42;').replaceAll('_', '&#95;')
    .replaceAll('`', '&#96;').replace(/[\r\n]+/g, ' ');
  const row = (values) => `| ${values.map(cell).join(' | ')} |`;
  const blocks = data.flatMap(({ heading, text = [], tables }) => [`## ${heading}`, ...text,
    ...(tables.length ? tables.flatMap(({ headers, rows, caption }) => [
      ...(caption ? [`**${cell(caption)}**`] : []),
      rows.length ? [row(headers), row(headers.map(() => '---')), ...rows.map(row)].join('\n') : t.none
    ]) : [t.none])]);
  return [`# ${t.title}`, ...blocks, ''].join('\n\n');
}

function load(path, schema) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (data?.schema !== schema) throw Error(`Expected ${schema} in ${path}`);
  return data;
}

export function writeReport({ scan: path, bench = [], format = 'html', lang = 'fr', out, invocation }) {
  if (!path || !out) throw Error('--scan and --out are required');
  if (!Object.hasOwn(labels, lang)) throw Error(`Unknown language: ${lang}`);
  if (!['html', 'json', 'md'].includes(format)) throw Error(`Unknown report format: ${format}`);
  const scan = load(path, 'greenskill.scan/1');
  const benches = bench.map((file) => load(file, 'greenskill.bench/1'));
  const data = sections(scan, benches, lang, invocation);
  const result = format === 'html' ? html(lang, data) : format === 'md' ? markdown(lang, data)
    : JSON.stringify({ schema: 'greenskill.report/1', lang, scan, benchmarks: benches, sections: data }, null, 2) + '\n';
  writeFileSync(out, result);
  return { out, format, lang };
}
