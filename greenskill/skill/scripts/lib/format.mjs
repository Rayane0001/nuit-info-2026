import { readFileSync } from 'node:fs';
import { rules, tool } from './scan.mjs';

export const json = value => JSON.stringify(value, null, 2) + '\n';
export const priorArt = JSON.parse(readFileSync(new URL('../prior-art.json', import.meta.url), 'utf8'));
export const catalogue = rules.map(({ detect, ...metadata }) =>
  ({ ...metadata, ...(priorArt.rules[metadata.id] && { creedengo: priorArt.rules[metadata.id] }) }));

export function markdown() {
  const sections = catalogue.map(rule => [
    '### `' + rule.id + '`',
    '',
    rule.title,
    '',
    `- Langages — ${rule.langs.join(', ')}`,
    `- Ressources — ${rule.resources.join(', ')}`,
    `- Sévérité / confiance — ${rule.severity} / ${rule.confidence}`,
    `- Support — ${rule.verified ? 'verified' : 'static'}`,
    `- Impact — ${rule.why}`,
    `- Correction — ${rule.fix}`,
    ...(rule.creedengo ? [`- Équivalent creedengo — ${rule.creedengo.gci.join(', ')}` +
      (rule.creedengo.match === 'partial' ? ' (partiel)' : '') +
      (rule.creedengo.note ? ` : ${rule.creedengo.note}` : '')] : []),
  ].join('\n'));
  return '# Catalogue GreenSkill\n\nGénéré par `gs.mjs rules --md`.\n\n' + sections.join('\n\n') + '\n';
}

function sarif(report) {
  const descriptors = catalogue.map(rule => ({
    id: rule.id, shortDescription: { text: rule.title },
    fullDescription: { text: rule.why }, help: { text: rule.fix },
  }));
  const levels = { high: 'error', medium: 'warning', low: 'note' };
  return json({
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { ...tool, rules: descriptors } },
      results: report.findings.map(finding => ({
        ruleId: finding.rule, level: levels[finding.severity],
        message: { text: finding.message },
        partialFingerprints: { greenskillSnippetHash: finding.id },
        locations: [{ physicalLocation: {
          artifactLocation: { uri: finding.file.split('/').map(encodeURIComponent).join('/') },
          region: { startLine: finding.line, startColumn: finding.column, endLine: finding.endLine },
        } }],
      })),
    }],
  });
}

function plain(report) {
  const lines = report.findings.map(finding =>
    `${finding.file}:${finding.line}:${finding.column} [${finding.rule}/${finding.confidence}] ${finding.message} — ${finding.fix}`);
  const skipped = report.files.skipped.length + report.files.unsupported
    + Object.values(report.files.excluded).reduce((total, count) => total + count, 0);
  const summary = `${report.findings.length} signalement(s), ${report.files.scanned} fichier(s) analysé(s), ${skipped} ignoré(s), ${report.suppressed} masqué(s)`
    + ` ; coût du skill (estimation) : ${report.selfCost.bytesRead} o lus, ${report.selfCost.outputBytes} o en sortie ≈ ${report.selfCost.estTokensIfPrinted} tokens`;
  return [...lines, summary].join('\n') + '\n';
}

export function formatScan(report, format) {
  const render = { text: plain, json, sarif }[format];
  let output = render(report);
  while (Buffer.byteLength(output) !== report.selfCost.outputBytes) {
    report.selfCost.outputBytes = Buffer.byteLength(output);
    report.selfCost.estTokensIfPrinted = Math.ceil(report.selfCost.outputBytes / 4);
    output = render(report);
  }
  return output;
}
