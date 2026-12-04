import { json } from '@sveltejs/kit';
import { limit, platformEnv } from '#lib/server/db.ts';
import { cabinetState, COOKIE, createVisit, ownerVisit, VISIT_SECONDS } from '#mcp/security/cabinet.ts';
import { cabinetHeaders, checkHost, checkOrigin } from '#mcp/security/http.ts';

export async function POST(event) {
	event.setHeaders(cabinetHeaders);
	const env = platformEnv();
	checkOrigin(event.request, event.url, env);
	await limit(env.RL_BILLETS, event);
	const { cookie, ...visit } = await createVisit(env.DB);
	event.cookies.set(COOKIE, cookie, { path: '/api/cabinet', httpOnly: true, sameSite: 'strict', maxAge: VISIT_SECONDS });
	return json(visit, { status: 201 });
}

export async function GET(event) {
	event.setHeaders(cabinetHeaders);
	const env = platformEnv();
	checkHost(event.url, env);
	await limit(env.RL_MISES, event, 'cabinet-poll');
	const cookie = event.cookies.get(COOKIE);
	if (cookie === undefined) return new Response(null, { status: 204 });
	return json(await cabinetState(env.DB, await ownerVisit(env.DB, cookie)));
}
