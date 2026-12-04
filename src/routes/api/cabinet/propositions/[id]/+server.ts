import { error, json } from '@sveltejs/kit';
import { limit, platformEnv } from '#lib/server/db.ts';
import { COOKIE, ownerVisit } from '#mcp/security/cabinet.ts';
import { billetSchema, boundedRequest, cabinetHeaders, checkOrigin } from '#mcp/security/http.ts';
import { decide, decisionSchema } from '#mcp/security/proposals.ts';

export async function POST(event) {
	event.setHeaders(cabinetHeaders);
	const env = platformEnv();
	checkOrigin(event.request, event.url, env, true);
	if (event.request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
		error(403, 'Une décision doit être envoyée en JSON.');
	}
	await limit(env.RL_BILLETS, event, 'cabinet-decisions');
	const visit = await ownerVisit(env.DB, event.cookies.get(COOKIE));
	if (!billetSchema.safeParse(event.params.id).success) error(404, 'Proposition inconnue.');
	const request = await boundedRequest(event.request, 1024);
	const body = decisionSchema.safeParse(await request.json().catch(() => undefined));
	if (!body.success) error(403, 'Décision non autorisée.');
	return json(await decide(env.DB, visit, event.params.id, body.data));
}
