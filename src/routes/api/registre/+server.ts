import { error, json } from '@sveltejs/kit';
import { allMises, counts, limit, platformEnv } from '#lib/server/db.ts';
import { appendJournal, readJournal } from '#lib/server/journal.ts';

export async function GET() {
	const { DB } = platformEnv();
	// The rows and the counter kept beside them, read apart: the room checks that both say the same.
	const [mises, compteur, journal] = await Promise.all([allMises(DB), counts(DB), readJournal(DB)]);
	return json({ mises, compteur, journal }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(event) {
	const env = platformEnv();
	await limit(env.RL_MISES, event);
	const body = await event.request.json().catch(() => error(400, 'Corps JSON invalide.'));
	await appendJournal(env.DB, body);
	return json(await readJournal(env.DB), { status: 201 });
}
