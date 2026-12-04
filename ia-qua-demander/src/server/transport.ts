import type { RequestEvent } from '@sveltejs/kit';
import { createMcpHandler } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { platformEnv } from '#lib/server/db.ts';
import { recordActivity } from '../security/cabinet.ts';
import { billetSchema, boundedRequest, checkOrigin } from '../security/http.ts';
import { museumServer } from './museum.ts';

const journalCall = z.object({
	jsonrpc: z.literal('2.0'),
	id: z.union([z.string(), z.number()]),
	method: z.enum(['tools/call', 'prompts/get']),
	params: z.object({ name: z.string(), arguments: z.object({ billet: billetSchema }) })
});
const labels = new Map([
	['parcourir_collection', 'Consultation de la collection.'],
	['lire_cartel', 'Lecture d’un cartel.'],
	['consulter_registre', 'Consultation du registre public.'],
	['etat_de_la_visite', 'Consultation de la visite.'],
	['proposer_mise', 'Demande de proposition au Cabinet.'],
	['visite_guidee', 'Demande de visite guidée.']
]);

export async function handleMcp(event: RequestEvent) {
	checkOrigin(event.request, event.url);
	const request = await boundedRequest(event.request, 16_384);
	const env = platformEnv();
	if (request.method === 'POST') {
		// Record requests at the boundary, including calls rejected by the tool input schema.
		const call = journalCall.safeParse(await request.clone().json().catch(() => undefined));
		if (call.success) {
			const { params: { name, arguments: { billet } } } = call.data;
			await recordActivity(env.DB, billet, labels.has(name) ? name : 'appel_inconnu', labels.get(name) ?? 'Appel MCP inconnu.');
		}
	}
	return createMcpHandler(() => museumServer(event, env)).fetch(request);
}
