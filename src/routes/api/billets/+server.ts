import { json } from '@sveltejs/kit';
import { createTicket, limit, platformEnv } from '#lib/server/db.ts';

export async function POST(event) {
	const env = platformEnv();
	await limit(env.RL_BILLETS, event);
	return json(await createTicket(env.DB, 'humain'), { status: 201 });
}
