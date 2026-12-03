// The subset of the D1 API the app uses (prepare/bind/all/first/run), backed by node:sqlite.
// Every statement's SQLite counters are accumulated so a request reports the rows it really stepped through.
import { DatabaseSync } from 'node:sqlite';

export function d1(schemaSql) {
	const db = new DatabaseSync(':memory:');
	db.exec(schemaSql);
	const stats = { queries: 0, rowsReturned: 0, fullscanStep: 0, sort: 0, vmStep: 0, sql: [] };
	const exec = (sql, args, fn) => {
		const s = db.prepare(sql);
		const out = fn(s, args);
		stats.queries++;
		stats.fullscanStep += s.stat('fullscanStep');
		stats.sort += s.stat('sort');
		stats.vmStep += s.stat('vmStep');
		stats.sql.push(sql.replace(/\s+/g, ' ').trim());
		return out;
	};
	const stmt = (sql, args = []) => ({
		bind: (...a) => stmt(sql, a),
		all: async () => {
			const results = exec(sql, args, (s, a) => s.all(...a));
			stats.rowsReturned += results.length;
			return { results };
		},
		first: async () => {
			const row = exec(sql, args, (s, a) => s.get(...a)) ?? null;
			if (row) stats.rowsReturned++;
			return row;
		},
		run: async () => ({ meta: { changes: Number(exec(sql, args, (s, a) => s.run(...a)).changes) } })
	});
	return {
		api: { prepare: (sql) => stmt(sql) },
		raw: db,
		stats,
		reset() {
			Object.assign(stats, { queries: 0, rowsReturned: 0, fullscanStep: 0, sort: 0, vmStep: 0, sql: [] });
		}
	};
}
