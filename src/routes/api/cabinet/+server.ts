import { json } from '@sveltejs/kit';
import { limit, platformEnv } from '#lib/server/db.ts';
import { cabinetState, COOKIE, createVisit, ownerVisit, VISIT_SECONDS } from '#mcp/security/cabinet.ts';
import { checkHost, checkOrigin } from '#mcp/security/http.ts';

const headers = { 'cache-control': 'no-store' };

export async function POST(event) {
	const env = platformEnv();
	checkOrigin(event.request, event.url, env);
	await limit(env.RL_BILLETS, event);
	const { cookie, ...visit } = await createVisit(env.DB);
	event.cookies.set(COOKIE, cookie, { path: '/api/cabinet', httpOnly: true, sameSite: 'strict', maxAge: VISIT_SECONDS });
	return json(visit, { status: 201, headers });
}

export async function GET(event) {
	const env = platformEnv();
	checkHost(event.url, env);
	const cookie = event.cookies.get(COOKIE);
	if (cookie === undefined) return new Response(null, { status: 204, headers });
	return json(await cabinetState(env.DB, await ownerVisit(env.DB, cookie)), { headers });
}
