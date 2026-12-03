import { error, json } from '@sveltejs/kit';
import { memoryIds } from '#lib/collection.ts';
import { tally } from '#lib/ledger.ts';
import { counts, limit, placeMise, platformEnv } from '#lib/server/db.ts';

export async function GET(event) {
	const { DB } = platformEnv();
	return json(tally(await counts(DB), memoryIds), { headers: { 'cache-control': 'no-store' } });
}

export async function POST(event) {
	const env = platformEnv();
	await limit(env.RL_MISES, event);
	const body = await event.request.json().catch(() => error(400, 'Corps JSON invalide.'));
	const status = (await placeMise(env.DB, body)) === 'created' ? 201 : 200;
	return json(tally(await counts(env.DB), memoryIds), { status });
}
