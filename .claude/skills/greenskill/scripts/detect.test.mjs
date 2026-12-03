import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { rules, scan } from './detect.mjs';

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = dirname(SCRIPTS_DIR);
const FIXTURES_DIR = join(SKILL_DIR, 'fixtures');

const FIXTURE_BY_RULE = {
	'cs-concat-loop': 'concat-loop.cs',
	'cs-count-gt-zero': 'count-gt-zero.cs',
	'cs-repeated-tolist': 'repeated-tolist.cs',
	'ts-await-in-loop': 'await-in-loop.ts',
	'ts-find-in-loop': 'find-in-loop.ts',
	'ts-json-deep-clone': 'json-deep-clone.ts',
	'ts-uncleaned-interval': 'uncleaned-interval.ts',
	'ts-regex-in-loop': 'regex-in-loop.ts',
	'ts-unbounded-fetch': 'unbounded-fetch.ts',
	'ts-full-lodash-import': 'full-lodash-import.ts',
	'svelte-effect-write-read': 'effect-write-read.svelte',
	'sql-select-star': 'select-star.sql',
	'sql-n-plus-one': 'n-plus-one.sql',
	'sql-missing-index': 'missing-index.sql'
};

function langForFile(name) {
	const ext = extname(name);
	if (ext === '.cs') return 'csharp';
	if (ext === '.svelte') return 'svelte';
	if (ext === '.sql') return 'sql';
	return 'ts';
}

describe('GreenSkill detector & catalogue', () => {
	test('catalogue.md rule IDs match detect.mjs rules 1-to-1', () => {
		const catalogue = readFileSync(join(SKILL_DIR, 'catalogue.md'), 'utf8');
		const catalogueIds = [...catalogue.matchAll(/^### `([a-z0-9-]+)`$/gm)].map((m) => m[1]);
		assert.ok(catalogueIds.length >= 10 && catalogueIds.length <= 14);
		assert.deepEqual(
			rules.map((r) => r.id),
			catalogueIds
		);
		assert.deepEqual(Object.keys(FIXTURE_BY_RULE), catalogueIds);
	});

	for (const [ruleId, fileName] of Object.entries(FIXTURE_BY_RULE)) {
		test(`rule ${ruleId} fires exclusively on fixture ${fileName}`, () => {
			const code = readFileSync(join(FIXTURES_DIR, fileName), 'utf8');
			const findings = scan(code, langForFile(fileName));
			assert.deepEqual(
				findings.map((f) => f.rule),
				[ruleId]
			);
			assert.ok(findings[0].line >= 1);
			assert.ok(findings[0].excerpt.length > 0);
		});
	}

	test('no rule fires on clean samples across csharp, ts, svelte, and sql', () => {
		const cleanCSharp = `
using System.Collections.Generic;
using System.Linq;
using System.Text;

public static class CleanArchive
{
    public static string BuildSummary(IEnumerable<string> rawItems)
    {
        var list = rawItems.Where(x => x.Length > 2).Select(x => x.Trim()).ToList();
        if (!list.Any()) return string.Empty;
        var sb = new StringBuilder();
        foreach (var item in list)
        {
            sb.Append(item).Append(", ");
        }
        return sb.ToString();
    }
}
`;
		assert.deepEqual(scan(cleanCSharp, 'csharp'), []);

		const cleanTs = `
import uniq from 'lodash/uniq';

const INV_RE = /^INV-\\d{4}$/;
let cachedCatalog: Promise<unknown> | undefined;

export async function loadClean(
	ids: string[],
	readCartel: (id: string) => Promise<string>,
	mises: { memoryId: string }[],
	memories: { id: string; title: string }[]
) {
	cachedCatalog ??= fetch('/data/collection.json', { cache: 'force-cache' }).then((r) => r.json());
	const cartels = await Promise.all(ids.map((id) => readCartel(id)));
	const byId = new Map(memories.map((m) => [m.id, m.title]));
	const titles = mises.map((m) => byId.get(m.memoryId)).filter(Boolean);
	const firstTitle = ids.map((id) => byId.get(id)).find((t) => Boolean(t));
	const valid = uniq(ids).filter((code) => INV_RE.test(code));
	const copy = structuredClone({ cartels, titles, firstTitle, valid });
	const timer = setInterval(() => {}, 5000);
	clearInterval(timer);
	return copy;
}
`;
		assert.deepEqual(scan(cleanTs, 'ts'), []);

		const cleanSvelte = `
<script lang="ts">
	let remaining = $state(7);
	const label = $derived(\`Souvenirs restants : \${remaining}\`);

	let patter = $state(null);
	$effect(() => {
		document.title = label;
		patter = null;
		fetch(label).then((p) => (patter = p));
	});
</script>

<p>{label}</p>
`;
		assert.deepEqual(scan(cleanSvelte, 'svelte'), []);

		const cleanSql = `
CREATE TABLE mises (
  ticket_id TEXT NOT NULL,
  jeton INTEGER NOT NULL,
  memory_id TEXT NOT NULL,
  PRIMARY KEY (ticket_id, jeton)
);
CREATE INDEX idx_mises_memory ON mises(memory_id);

SELECT memory_id, COUNT(jeton) FROM mises WHERE memory_id = 'm-2041' GROUP BY memory_id;
-- index: tickets(source)
SELECT id, started_at FROM tickets WHERE source = 'ia';
`;
		assert.deepEqual(scan(cleanSql, 'sql'), []);

		const benchAfter = readFileSync(join(FIXTURES_DIR, 'bench/await-in-loop.after.mjs'), 'utf8');
		assert.deepEqual(scan(benchAfter, 'ts'), []);
	});

	test('CLI detect.mjs walks fixtures directory and exits 0 with JSON findings', () => {
		const stdout = execFileSync(process.execPath, [join(SCRIPTS_DIR, 'detect.mjs'), FIXTURES_DIR], {
			encoding: 'utf8'
		});
		const findings = JSON.parse(stdout);
		const foundRules = new Set(findings.map((f) => f.rule));
		for (const ruleId of Object.keys(FIXTURE_BY_RULE)) {
			assert.ok(foundRules.has(ruleId), `Expected CLI output to include ${ruleId}`);
		}
	});

	test('measure.mjs fails loudly (non-zero exit) when after is slower than before', () => {
		const fast = join(FIXTURES_DIR, 'bench/await-in-loop.after.mjs');
		const slow = join(FIXTURES_DIR, 'bench/await-in-loop.before.mjs');
		assert.throws(
			() => execFileSync(process.execPath, [join(SCRIPTS_DIR, 'measure.mjs'), fast, slow, '3'], { stdio: 'pipe' }),
			(err) => err.status !== 0
		);
	});
});
