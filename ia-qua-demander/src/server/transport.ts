import type { RequestEvent } from '@sveltejs/kit';
import { createMcpHandler } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { limit, platformEnv } from '#lib/server/db.ts';
import { bearerBillet, boundedRequest, cabinetHeaders, checkOrigin } from '../security/http.ts';
import { startVisit } from '../security/cabinet.ts';
import { museumServer } from './museum.ts';

const messageSchema = z.object({
	jsonrpc: z.literal('2.0'),
	method: z.string(),
	params: z.object({ name: z.string().optional() }).optional()
});

export async function handleMcp(event: RequestEvent) {
	event.setHeaders(cabinetHeaders);
	const env = platformEnv();
	checkOrigin(event.request, event.url, env);
	await limit(env.RL_MISES, event, 'cabinet-mcp');
	const request = await boundedRequest(event.request, 16_384);
	// Let the transport report invalid JSON with its normal JSON-RPC error.
	const parsedBody: unknown = request.method === 'POST' ? await request.clone().json().catch(() => undefined) : undefined;
	const batch = Array.isArray(parsedBody) ? parsedBody : [parsedBody];
	const billet = bearerBillet(request);
	let authenticatedCall = false;
	for (const [index, raw] of batch.entries()) {
		if (index > 0) await limit(env.RL_MISES, event, 'cabinet-mcp');
		const message = messageSchema.safeParse(raw);
		if (!message.success) continue;
		authenticatedCall = true;
		if (message.data.method === 'tools/call' && message.data.params?.name === 'proposer_mise') {
			await limit(env.RL_BILLETS, event, 'cabinet-propositions');
		}
	}
	const visit = billet && authenticatedCall ? await startVisit(env.DB, billet) : undefined;
	const handler = createMcpHandler(() => museumServer(event, env, visit), {
		onerror: () => console.error('Le transport MCP du Cabinet a signalé une erreur.')
	});
	const response = await handler.fetch(request, { parsedBody });
	if (response.status === 405) response.headers.set('allow', 'POST');
	return response;
}
