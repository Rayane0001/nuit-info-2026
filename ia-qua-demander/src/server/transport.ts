import type { RequestEvent } from '@sveltejs/kit';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { platformEnv } from '#lib/server/db.ts';
import { boundedRequest, checkOrigin } from '../security/http.ts';
import { museumServer } from './museum.ts';

export async function handleMcp(event: RequestEvent) {
	const env = platformEnv();
	checkOrigin(event.request, event.url, env);
	const request = await boundedRequest(event.request, 16_384);
	return createMcpHandler(() => museumServer(event, env)).fetch(request);
}
