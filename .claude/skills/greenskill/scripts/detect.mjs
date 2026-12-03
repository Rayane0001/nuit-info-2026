import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP_DIRS = new Set(['node_modules', '.svelte-kit', 'build', '.git', '.wrangler']);

const EXT_TO_LANG = {
	'.ts': 'ts',
	'.mts': 'ts',
	'.cts': 'ts',
	'.tsx': 'ts',
	'.js': 'ts',
	'.mjs': 'ts',
	'.cjs': 'ts',
	'.jsx': 'ts',
	'.svelte': 'svelte',
	'.sql': 'sql',
	'.cs': 'csharp'
};

function normalizeLang(lang) {
	const key = String(lang || '').toLowerCase().trim();
	if (['ts', 'js', 'ts/js', 'javascript', 'typescript'].includes(key)) return 'ts';
	if (['svelte', 'ts/js/svelte'].includes(key)) return 'svelte';
	if (key === 'sql') return 'sql';
	if (['csharp', 'cs', 'c#'].includes(key)) return 'csharp';
	throw new Error(`Unsupported language: ${lang}`);
}

// Keep string literals intact (e.g. "https://...") while replacing comments with spaces to preserve line numbers.
function stripCodeComments(text) {
	return text.replace(
		/(['"`])(?:\\.|(?!\1)[\s\S])*?\1|\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g,
		(match, quote) => (quote ? match : match.replace(/[^\n]/g, ' '))
	);
}

function stripSqlComments(text) {
	return text.replace(
		/(')(?:''|(?!\1)[\s\S])*?\1|\/\*[\s\S]*?\*\/|--.*/g,
		(match, quote) => (quote ? match : match.replace(/[^\n]/g, ' '))
	);
}

function lineAt(text, index) {
	let line = 1;
	for (let i = 0; i < index && i < text.length; i++) {
		if (text.charCodeAt(i) === 10) line++;
	}
	return line;
}

function findClosing(text, start, openCh, closeCh) {
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		const ch = text[i];
		if (ch === "'" || ch === '"' || ch === '`') {
			const quote = ch;
			for (i++; i < text.length; i++) {
				if (text[i] === '\\') i++;
				else if (text[i] === quote) break;
			}
			continue;
		}
		if (ch === openCh) depth++;
		else if (ch === closeCh && --depth === 0) return i;
	}
	return text.length - 1;
}

function getLoopRanges(clean, { includeCallbacks = false, skipForAwait = false } = {}) {
	const ranges = [];
	for (const m of clean.matchAll(/\b(for|foreach|while)\b(\s+await)?\s*\(/g)) {
		if (skipForAwait && m[2]) continue;
		const openParen = m.index + m[0].length - 1;
		const closeParen = findClosing(clean, openParen, '(', ')');
		let cursor = closeParen + 1;
		while (cursor < clean.length && /\s/.test(clean[cursor])) cursor++;
		if (clean[cursor] === '{') {
			ranges.push([cursor, findClosing(clean, cursor, '{', '}')]);
		} else {
			const semi = clean.indexOf(';', cursor);
			ranges.push([cursor, semi === -1 ? clean.length - 1 : semi]);
		}
	}
	if (includeCallbacks) {
		const cbRe = /\.\s*(?:forEach|map|filter|reduce|some|every|flatMap)\s*\(/g;
		for (const m of clean.matchAll(cbRe)) {
			const openParen = m.index + m[0].length - 1;
			ranges.push([openParen + 1, findClosing(clean, openParen, '(', ')') - 1]);
		}
	}
	return ranges;
}

function inRanges(ranges, index) {
	return ranges.some(([start, end]) => index >= start && index <= end);
}

export const rules = [
	{
		id: 'cs-concat-loop',
		langs: ['csharp'],
		check({ clean }) {
			const ranges = getLoopRanges(clean);
			const stringVars = new Set();
			for (const m of clean.matchAll(/\bstring\s+([A-Za-z_]\w*)\b|\bvar\s+([A-Za-z_]\w*)\s*=\s*(?:\$?""|string\.Empty)\b/g)) {
				stringVars.add(m[1] || m[2]);
			}
			const hits = [];
			for (const m of clean.matchAll(/\b([A-Za-z_]\w*)\s*\+=\s*([^\n;]+)/g)) {
				if (inRanges(ranges, m.index) && (stringVars.has(m[1]) || /["']|\.ToString\s*\(/.test(m[2]))) {
					hits.push(lineAt(clean, m.index));
				}
			}
			return hits;
		}
	},
	{
		id: 'cs-count-gt-zero',
		langs: ['csharp'],
		check({ clean }) {
			const hits = [];
			clean.split('\n').forEach((line, idx) => {
				if (/\.Count\s*\([^)]*\)\s*(?:>\s*0|!=\s*0|>=\s*1)\b|\b0\s*<\s*[\w.)]+\.Count\s*\(/.test(line)) {
					hits.push(idx + 1);
				}
			});
			return hits;
		}
	},
	{
		id: 'cs-repeated-tolist',
		langs: ['csharp'],
		check({ clean }) {
			const hits = [];
			const ranges = getLoopRanges(clean);
			for (const m of clean.matchAll(/\.(?:ToList|ToArray)\s*\(\s*\)/g)) {
				if (inRanges(ranges, m.index)) hits.push(lineAt(clean, m.index));
			}
			for (const m of clean.matchAll(/\.(?:ToList|ToArray)\s*\(\s*\)[^;]*?(\.(?:ToList|ToArray)\s*\(\s*\))/g)) {
				hits.push(lineAt(clean, m.index + m[0].lastIndexOf(m[1])));
			}
			for (const m of clean.matchAll(/\b(?:var|I?List<[^>]+>|IEnumerable<[^>]+>)\s+([A-Za-z_]\w*)\s*=[^;]*?\.(?:ToList|ToArray)\s*\(\s*\)/g)) {
				const re = new RegExp(`\\b${m[1]}\\s*\\.\\s*(?:Where|Select|OrderBy|OrderByDescending|Skip|Take|Distinct)\\b[^;]*?(\\.(?:ToList|ToArray)\\s*\\(\\s*\\))`, 'g');
				for (const m2 of clean.matchAll(re)) {
					hits.push(lineAt(clean, m2.index + m2[0].lastIndexOf(m2[1])));
				}
			}
			const deferredVars = new Set();
			for (const m of clean.matchAll(/\bIEnumerable<[^>]+>\s+([A-Za-z_]\w*)\b/g)) deferredVars.add(m[1]);
			for (const m of clean.matchAll(/\bvar\s+([A-Za-z_]\w*)\s*=([^;]+);/g)) {
				if (/\.(?:Where|Select|OrderBy|GroupBy)\s*\(/.test(m[2]) && !/\.(?:ToList|ToArray|ToDictionary|ToHashSet|Count|Any|First|Single|Sum)\s*\(/.test(m[2])) {
					deferredVars.add(m[1]);
				}
			}
			for (const v of deferredVars) {
				const enumRe = new RegExp(`\\b${v}\\s*\\.\\s*(?:Count|Any|First|FirstOrDefault|Single|Last|Sum|Min|Max|ToList|ToArray|Where|Select)\\s*\\(|\\bforeach\\s*\\([^)]*\\bin\\s+${v}\\b`, 'g');
				const uses = [...clean.matchAll(enumRe)];
				if (uses.length >= 2) hits.push(lineAt(clean, uses[1].index));
			}
			return hits;
		}
	},
	{
		id: 'ts-await-in-loop',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			const ranges = getLoopRanges(clean, { skipForAwait: true });
			return [...clean.matchAll(/\bawait\b(?!\s+Promise\.all(?:Settled)?\b)/g)]
				.filter((m) => inRanges(ranges, m.index))
				.map((m) => lineAt(clean, m.index));
		}
	},
	{
		id: 'ts-find-in-loop',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			const ranges = getLoopRanges(clean, { includeCallbacks: true });
			return [...clean.matchAll(/\.\s*(?:find|findIndex|includes)\s*\(/g)]
				.filter((m) => inRanges(ranges, m.index))
				.map((m) => lineAt(clean, m.index));
		}
	},
	{
		id: 'ts-json-deep-clone',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			return [...clean.matchAll(/\bJSON\.parse\s*\(\s*JSON\.stringify\s*\(/g)].map((m) => lineAt(clean, m.index));
		}
	},
	{
		id: 'ts-uncleaned-interval',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			if (/\bclearInterval\s*\(/.test(clean)) return [];
			return [...clean.matchAll(/\bsetInterval\s*\(/g)].map((m) => lineAt(clean, m.index));
		}
	},
	{
		id: 'ts-regex-in-loop',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			const ranges = getLoopRanges(clean, { includeCallbacks: true });
			return [...clean.matchAll(/\bnew\s+RegExp\s*\(/g)]
				.filter((m) => inRanges(ranges, m.index))
				.map((m) => lineAt(clean, m.index));
		}
	},
	{
		id: 'ts-unbounded-fetch',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			const hasFileCache = /\bcaches\.(?:default|open)\b|\?\?=\s*fetch\b|\bcache\.(?:get|set|has)\s*\(|\bif\s*\(\s*cached\b/.test(clean);
			const hits = [];
			const re = /\bfetch\s*\(\s*(['"`])([^'"`]+)\1(?:\s*,\s*\{([\s\S]*?)\})?\s*\)/g;
			for (const m of clean.matchAll(re)) {
				const [, , url, opts = ''] = m;
				const isStatic = /\.(?:json|csv|txt|xml|yaml|yml|svg|md)(?:$|\?)|\/(?:static|assets|data)\//i.test(url);
				const hasCallCache = /\bcache\s*:\s*['"](?:force-cache|only-if-cached)['"]|\bcacheEverything\s*:\s*true\b/.test(opts);
				const forcesBypass = /\bcache\s*:\s*['"](?:no-store|reload)['"]/.test(opts);
				if (isStatic && (forcesBypass || (!hasCallCache && !hasFileCache))) {
					hits.push(lineAt(clean, m.index));
				}
			}
			return hits;
		}
	},
	{
		id: 'ts-full-lodash-import',
		langs: ['ts', 'svelte'],
		check({ clean }) {
			const hits = [];
			clean.split('\n').forEach((line, idx) => {
				if (/\bfrom\s+['"]lodash['"]|\brequire\s*\(\s*['"]lodash['"]\s*\)/.test(line)) hits.push(idx + 1);
			});
			return hits;
		}
	},
	{
		id: 'svelte-effect-write-read',
		langs: ['svelte'],
		check({ clean }) {
			const hits = [];
			for (const m of clean.matchAll(/\$effect\s*\(\s*(?:async\s*)?\(\s*\)\s*=>\s*\{/g)) {
				const openBrace = m.index + m[0].length - 1;
				const closeBrace = findClosing(clean, openBrace, '{', '}');
				const body = clean.slice(openBrace + 1, closeBrace);
				let tracked = body;
				for (const u of body.matchAll(/\buntrack\s*\(/g)) {
					const uOpen = u.index + u[0].length - 1;
					const uClose = findClosing(body, uOpen, '(', ')');
					tracked = tracked.slice(0, u.index) + ' '.repeat(uClose - u.index + 1) + tracked.slice(uClose + 1);
				}
				const locals = new Set(['true', 'false', 'null', 'undefined']);
				for (const decl of body.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) locals.add(decl[1]);
				for (const rw of body.matchAll(/(?<!\.)\b([A-Za-z_$][\w$]*)\s*(?:\+\+|--|\+=|-=|\*=|\/=)|(?:\+\+|--)\s*(?<!\.)\b([A-Za-z_$][\w$]*)/g)) {
					const id = rw[1] || rw[2];
					if (!locals.has(id)) hits.push(lineAt(clean, openBrace + 1 + rw.index));
				}
				for (const assign of body.matchAll(/(?<!\.)\b([A-Za-z_$][\w$]*)\s*=(?![=>])/g)) {
					const id = assign[1];
					if (locals.has(id)) continue;
					// Every assignment to id is a write, not a read: only a remaining mention makes the effect depend on it.
					const reads = tracked.replace(new RegExp(`(?<!\\.)\\b${id}\\s*=(?![=>])`, 'g'), '');
					if (new RegExp(`(?<!\\.)\\b${id}\\b`).test(reads)) {
						hits.push(lineAt(clean, openBrace + 1 + assign.index));
					}
				}
			}
			return hits;
		}
	},
	{
		id: 'sql-select-star',
		langs: ['sql'],
		check({ sqlClean }) {
			return [...sqlClean.matchAll(/\bSELECT\s+(?:DISTINCT\s+)?\*\s+FROM\b/gi)].map((m) => lineAt(sqlClean, m.index));
		}
	},
	{
		id: 'sql-n-plus-one',
		langs: ['sql'],
		check({ sqlClean }) {
			const hits = [];
			for (const m of sqlClean.matchAll(/(?:(?<!END\s)\bLOOP\b|\bWHILE\b[^;]*?\bBEGIN\b)([\s\S]*?)\bEND(?:\s+LOOP)?\b/gi)) {
				const bodyStart = m.index + m[0].indexOf(m[1]);
				for (const s of m[1].matchAll(/\bSELECT\b/gi)) {
					hits.push(lineAt(sqlClean, bodyStart + s.index));
				}
			}
			const counts = new Map();
			for (const m of sqlClean.matchAll(/\bSELECT\b(?:(?!\bSELECT\b)[^;])*?\bFROM\s+([A-Za-z_]\w*)(?:(?!\bSELECT\b)[^;])*?\bWHERE\s+([A-Za-z_]\w*)\s*=/gi)) {
				const key = `${m[1].toLowerCase()}.${m[2].toLowerCase()}`;
				const list = counts.get(key) || [];
				list.push(lineAt(sqlClean, m.index));
				counts.set(key, list);
			}
			for (const list of counts.values()) {
				if (list.length >= 3) hits.push(list[1]);
			}
			return hits;
		}
	},
	{
		id: 'sql-missing-index',
		langs: ['sql'],
		check({ raw, sqlClean }) {
			const indexedCols = new Set(['id', 'rowid']);
			for (const m of sqlClean.matchAll(/\bCREATE\s+(?:UNIQUE\s+)?INDEX\b[^;]*?\(\s*([^)]+)\)/gi)) {
				for (const part of m[1].split(',')) {
					const col = part.trim().split(/\s+/)[0];
					if (col) indexedCols.add(col.toLowerCase());
				}
			}
			// Only the leading column of a composite PRIMARY KEY satisfies standalone equality predicates.
			for (const m of sqlClean.matchAll(/\bPRIMARY\s+KEY\s*\(\s*([A-Za-z_]\w*)/gi)) {
				indexedCols.add(m[1].toLowerCase());
			}
			for (const m of sqlClean.matchAll(/\b([A-Za-z_]\w*)\s+[A-Za-z]+\s+[^,;)]*\bPRIMARY\s+KEY\b/gi)) {
				if (m[1].toUpperCase() !== 'CONSTRAINT') indexedCols.add(m[1].toLowerCase());
			}
			for (const m of raw.matchAll(/--\s*index\s*:\s*([^\n]+)|\/\*+\s*INDEX\b([\s\S]*?)\*\//gi)) {
				const hint = m[1] || m[2] || '';
				for (const id of hint.matchAll(/\b([A-Za-z_]\w*)\b/g)) indexedCols.add(id[1].toLowerCase());
			}
			const hits = [];
			const queryRe = /\bSELECT\b(?:(?!\bSELECT\b)[^;])*?\bFROM\s+[A-Za-z_]\w*(?:(?!\bSELECT\b)[^;])*?\b(WHERE\s+([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*(?:=|>|<|>=|<=|LIKE\b|IN\b))/gi;
			for (const m of sqlClean.matchAll(queryRe)) {
				if (/\bINDEXED\s+BY\b|\bUSE\s+INDEX\b/i.test(m[0])) continue;
				const col = m[2].split('.').pop().toLowerCase();
				if (!indexedCols.has(col)) {
					hits.push(lineAt(sqlClean, m.index + m[0].lastIndexOf(m[1])));
				}
			}
			return hits;
		}
	}
];

export function scan(text, lang) {
	const norm = normalizeLang(lang);
	const rawLines = text.split('\n');
	const ctx = {
		raw: text,
		clean: norm === 'sql' ? '' : stripCodeComments(text),
		sqlClean: norm === 'sql' ? stripSqlComments(text) : ''
	};
	const findings = [];
	const seen = new Set();
	for (const rule of rules) {
		if (!rule.langs.includes(norm)) continue;
		for (const line of rule.check(ctx)) {
			const key = `${rule.id}:${line}`;
			if (seen.has(key)) continue;
			seen.add(key);
			findings.push({
				rule: rule.id,
				line,
				excerpt: (rawLines[line - 1] || '').trim()
			});
		}
	}
	return findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
}

function detectFileLang(filePath) {
	if (filePath.endsWith('.svelte.ts') || filePath.endsWith('.svelte.js')) return 'svelte';
	return EXT_TO_LANG[extname(filePath).toLowerCase()] || null;
}

function walk(targetPath, out = []) {
	const st = statSync(targetPath);
	if (st.isDirectory()) {
		for (const entry of readdirSync(targetPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
			if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
			walk(join(targetPath, entry.name), out);
		}
		return out;
	}
	const lang = detectFileLang(targetPath);
	if (!lang) return out;
	const text = readFileSync(targetPath, 'utf8');
	for (const f of scan(text, lang)) {
		out.push({ rule: f.rule, file: targetPath, line: f.line, excerpt: f.excerpt });
	}
	return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const targets = process.argv.slice(2);
	if (targets.length === 0) {
		console.error('Usage: node detect.mjs <path...>');
		process.exit(1);
	}
	const findings = [];
	for (const target of targets) {
		walk(target, findings);
	}
	console.log(JSON.stringify(findings, null, 2));
}
