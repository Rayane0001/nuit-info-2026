import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

export function testDatabase() {
	const sqlite = new DatabaseSync(':memory:');
	for (const migration of ['0001_init.sql', '0002_cabinet.sql', '0003_cabinet_remediation.sql']) {
		sqlite.exec(readFileSync(new URL(`../../../migrations/${migration}`, import.meta.url), 'utf8'));
	}
	function prepare(sql: string) {
		const statement = sqlite.prepare(sql);
		let args: SQLInputValue[] = [];
		return {
			bind(...values: SQLInputValue[]) { args = values; return this; },
			async first() { return statement.get(...args) ?? null; },
			async all() { return { results: statement.all(...args) }; },
			execute() { return { meta: { changes: Number(statement.run(...args).changes) } }; },
			async run() { return this.execute(); }
		};
	}
	const db = {
		prepare,
		async batch(statements: ReturnType<typeof prepare>[]) {
			sqlite.exec('BEGIN');
			try {
				const results = statements.map((statement) => statement.execute());
				sqlite.exec('COMMIT');
				return results;
			} catch (error) {
				sqlite.exec('ROLLBACK');
				throw error;
			}
		}
	};
	return { db: db as unknown as D1Database, sqlite };
}
