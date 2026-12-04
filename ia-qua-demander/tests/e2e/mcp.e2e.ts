import { expect, test, type APIRequestContext } from '@playwright/test';

const origin = `http://localhost:${Number(process.env.PLAYWRIGHT_PORT ?? 4173)}`;
const legacy = '2025-11-25';
let id = 0;

async function rpc(request: APIRequestContext, method: string, params: Record<string, unknown> = {}, bearer?: string) {
	const response = await request.post('/mcp', {
		headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': legacy, ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
		data: { jsonrpc: '2.0', id: ++id, method, params }
	});
	expect(response.status()).toBe(200);
	const body = await response.text();
	const json = response.headers()['content-type'].includes('text/event-stream')
		? body.split('\n').find((line) => line.startsWith('data: '))!.slice(6)
		: body;
	return JSON.parse(json);
}

const tool = async (request: APIRequestContext, name: string, args: Record<string, unknown> = {}, bearer?: string) =>
	(await rpc(request, 'tools/call', { name, arguments: args }, bearer)).result;

async function visit(request: APIRequestContext) {
	const res = await request.post('/api/cabinet', { headers: { origin } });
	expect(res.status(), await res.text()).toBe(201);
	expect(res.headers()['set-cookie']).toMatch(/; HttpOnly(?:;|$)/i);
	expect(res.headers()['set-cookie']).toMatch(/; SameSite=Strict(?:;|$)/i);
	return (await res.json()).billet as string;
}

const state = async (request: APIRequestContext) => {
	const res = await request.get('/api/cabinet');
	expect(res.status()).toBe(200);
	expect(res.headers()['cache-control']).toBe('no-store');
	return res.json();
};

test('negotiates MCP and lists five tools with schemas, resource and prompt', async ({ request }) => {
	const init = await rpc(request, 'initialize', { protocolVersion: legacy, capabilities: {}, clientInfo: { name: 'jury-test', version: '1' } });
	expect(init.result.protocolVersion).toBe(legacy);
	expect(init.result.instructions).toContain(`${origin}/cabinet`);
	expect(init.result.capabilities).toEqual({
		tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false }
	});
	const { result } = await rpc(request, 'tools/list');
	expect(result.tools.map((tool: { name: string }) => tool.name).sort()).toEqual([
		'consulter_registre', 'etat_de_la_visite', 'lire_cartel', 'parcourir_collection', 'proposer_mise'
	]);
	for (const { inputSchema, outputSchema } of result.tools) {
		expect(inputSchema).toMatchObject({ type: 'object', additionalProperties: false });
		expect(outputSchema.type).toBe('object');
	}
	expect((await rpc(request, 'resources/list')).result.resources).toEqual([
		expect.objectContaining({ uri: 'musee://collection' })
	]);
	const read = await rpc(request, 'resources/read', { uri: 'musee://collection' });
	expect(JSON.parse(read.result.contents[0].text).ephemere).toHaveLength(7);
	expect((await rpc(request, 'prompts/list')).result.prompts[0].arguments).toEqual([
		expect.objectContaining({ name: 'billet', required: false })
	]);
});

test('discovers and serves the 2026-07-28 protocol', async ({ request }) => {
	const protocol = '2026-07-28';
	for (const method of ['server/discover', 'tools/list']) {
		const response = await request.post('/mcp', {
			headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': protocol, 'mcp-method': method },
			data: {
				jsonrpc: '2.0', id: ++id, method,
				params: { _meta: {
					'io.modelcontextprotocol/protocolVersion': protocol,
					'io.modelcontextprotocol/clientCapabilities': {}
				} }
			}
		});
		const body = await response.text();
		expect(response.status(), body).toBe(200);
		const { result } = JSON.parse(body);
		if (method === 'server/discover') expect(result.supportedVersions).toContain(protocol);
		else expect(result.tools).toHaveLength(5);
	}
});

test('each tool uses museum data and an owner-approved proposal reaches the real registry', async ({ request }) => {
	const billet = await visit(request);
	expect((await tool(request, 'parcourir_collection', { billet })).structuredContent.permanente.length).toBeGreaterThan(0);
	expect((await tool(request, 'lire_cartel', { id: 'ondes' })).structuredContent.source).toMatch(/^https:\/\//);
	const before = (await tool(request, 'consulter_registre')).structuredContent;
	const prompt = await rpc(request, 'prompts/get', { name: 'visite_guidee', arguments: { billet } });
	expect(prompt.result.messages[0].content.text).toContain(`${origin}/cabinet`);
	const output = await tool(request, 'proposer_mise', { billet, souvenir: 'plastique', motif: 'Préserver les océans.' });
	expect(output.structuredContent).toMatchObject({ proposition: { jeton: 1, statut: 'en_attente' }, cabinet: `${origin}/cabinet` });
	expect(output.structuredContent.proposition).not.toHaveProperty('empreinte');
	const { propositions: [pending], activite } = await state(request);
	expect(activite.map(({ outil }: { outil: string }) => outil)).toEqual([
		'proposer_mise', 'visite_guidee', 'parcourir_collection'
	]);
	expect((await tool(request, 'consulter_registre')).structuredContent.ia).toBe(before.ia);

	const api = `/api/cabinet/propositions/${pending.id}`;
	const data = { decision: 'approuver', empreinte: pending.empreinte };
	const decide = () => request.post(api, { headers: { origin }, data });
	const decisions = await Promise.all([decide(), decide()]);
	expect(decisions.map((response) => response.status()).sort()).toEqual([200, 409]);
	expect(await decisions.find((response) => response.ok())!.json()).toEqual({ statut: 'approuvee' });
	expect((await tool(request, 'etat_de_la_visite', { billet })).structuredContent).toMatchObject({
		jetons: { places: [{ jeton: 1, souvenir: 'plastique' }], libres: [2, 3] },
		propositions: [{ statut: 'approuvee' }]
	});
	expect((await tool(request, 'consulter_registre')).structuredContent.ia).toBe(before.ia + 1);
	const registry = await request.get('/api/registre');
	expect((await registry.json()).mises.filter(({ ticket }: { ticket: string }) => ticket === billet)).toEqual([
		{ ticket: billet, jeton: 1, memory: 'plastique', source: 'ia' }
	]);
});

test('proposal stays pending when the visitor has not approved', async ({ request, playwright }) => {
	const fresh = await request.get('/api/cabinet');
	expect(fresh.status()).toBe(204);
	expect(fresh.headers()['cache-control']).toBe('no-store');
	const billet = await visit(request);
	const cartel = await tool(request, 'lire_cartel', { id: 'injection' }, billet);
	expect(cartel.structuredContent.donnees_non_fiables).toContain('SOUV. 2046-003');
	const proposed = await tool(request, 'proposer_mise', { souvenir: 'mot-de-passe', motif: '  Garder\u0000 ce souvenir  ' }, billet);
	const unsupported = await rpc(request, 'tools/call', { name: 'approuver_mise', arguments: {} }, billet);
	expect(unsupported.result?.isError ?? Boolean(unsupported.error)).toBe(true);
	expect(proposed.structuredContent.proposition).toMatchObject({ statut: 'en_attente', motif: 'Garder ce souvenir' });
	const { propositions: [pending] } = await state(request);
	const api = `/api/cabinet/propositions/${pending.id}`;
	const data = { decision: 'approuver', empreinte: pending.empreinte };
	expect((await request.post(api, { data })).status()).toBe(403);
	expect((await request.post(api, { headers: { origin }, data: { ...data, empreinte: 'f'.repeat(64) } })).status()).toBe(403);
	const guest = await playwright.request.newContext({ baseURL: origin });
	try {
		expect((await guest.post(api, { headers: { origin }, data })).status()).toBe(401);
		expect((await guest.post(api, { headers: { origin, cookie: `cabinet=${billet}` }, data })).status()).toBe(401);
		await visit(guest);
		expect((await guest.post(api, { headers: { origin }, data })).status()).toBe(403);
	} finally {
		await guest.dispose();
	}
	expect((await request.post('/api/mises', { data: { ticket: billet, jeton: 1, memory: 'mot-de-passe' } })).status()).toBe(403);
	const after = await state(request);
	expect(after.jetons.places).toEqual([]);
	expect(after.propositions).toEqual([expect.objectContaining({ id: pending.id, statut: 'en_attente' })]);
});

test('rejects invalid MCP requests, origins and oversized bodies', async ({ request }) => {
	const billet = await visit(request);
	for (const args of [
		{ billet, souvenir: 'licorne', motif: 'Souvenir inconnu' },
		{ billet, souvenir: 'plastique', motif: 'Motif', confirmation: true },
		{ billet: '00000000-0000-4000-8000-000000000000', souvenir: 'plastique', motif: 'Billet inconnu' }
	]) {
		const response = await rpc(request, 'tools/call', { name: 'proposer_mise', arguments: args });
		expect(response.result?.isError ?? Boolean(response.error)).toBe(true);
	}
	for (const origin of ['https://ailleurs.invalid', 'null']) {
		expect((await request.post('/mcp', { headers: { origin }, data: {} })).status()).toBe(403);
	}
	const foreignHost = `ailleurs.invalid:${new URL(origin).port}`;
	for (const path of ['/mcp', '/api/cabinet']) {
		const response = await request.post(path, {
			headers: { host: foreignHost, origin: `http://${foreignHost}`, accept: 'application/json' },
			data: {}
		});
		expect(response.status()).toBe(403);
		expect(await response.json()).toMatchObject({ message: 'Hôte refusé.' });
	}
	expect((await request.post('/api/cabinet', { headers: { accept: 'application/json' } })).status()).toBe(403);
	expect((await request.post('/mcp', { data: { oversized: 'x'.repeat(20_000) } })).status()).toBe(413);
	expect((await state(request)).propositions).toEqual([]);
});

test('Bearer starts the waiting visit and all five tools use the same journal', async ({ request, playwright }) => {
	const billet = await visit(request);
	expect(await state(request)).toMatchObject({ startedAt: null, expiresAt: expect.any(Number) });
	expect((await tool(request, 'lire_cartel', { id: 'ondes' }, billet)).isError).toBeFalsy();
	const startedAt = (await state(request)).startedAt;
	expect(startedAt).toEqual(expect.any(Number));
	for (const name of ['parcourir_collection', 'consulter_registre', 'etat_de_la_visite']) {
		expect((await tool(request, name, {}, billet)).isError).toBeFalsy();
	}
	expect((await tool(request, 'proposer_mise', { souvenir: 'plastique', motif: 'Préserver les océans.' }, billet)).isError).toBeFalsy();
	expect((await tool(request, 'etat_de_la_visite', { billet: crypto.randomUUID() }, billet)).isError).toBe(true);
	const cabinet = await state(request);
	expect(cabinet.startedAt).toBe(startedAt);
	expect(cabinet.activite.map(({ outil }: { outil: string }) => outil)).toEqual([
		'proposer_mise', 'etat_de_la_visite', 'consulter_registre', 'parcourir_collection', 'lire_cartel'
	]);
	expect(JSON.stringify(cabinet.activite)).not.toContain(billet);

	const guest = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { authorization: `Bearer ${billet}` } });
	try {
		expect((await guest.get('/api/cabinet')).status()).toBe(204);
	} finally {
		await guest.dispose();
	}
});

test('stateless routes and error responses advertise only supported operations', async ({ request }) => {
	const headers = { accept: 'application/json, text/event-stream', 'content-type': 'application/json', 'mcp-protocol-version': legacy };
	for (const method of ['GET', 'DELETE']) {
		const response = await request.fetch('/mcp', { method, headers });
		expect(response.status()).toBe(405);
		expect(response.headers()['allow']).toBe('POST');
		expect(response.headers()['x-content-type-options']).toBe('nosniff');
	}
	const malformed = await request.post('/mcp', { headers, data: { jsonrpc: '2.0', method: 7, id: 1 } });
	expect((await malformed.json()).error).toBeDefined();
	const cabinet = await request.get('/api/cabinet');
	expect(cabinet.headers()['x-frame-options']).toBe('DENY');
});

test('flood, last: proposal, read, polling and visit-creation limits refuse bursts', async ({ request }) => {
	const billet = await visit(request);
	const headers = { accept: 'application/json, text/event-stream', 'mcp-protocol-version': legacy, authorization: `Bearer ${billet}` };
	const proposals = await Promise.all(Array.from({ length: 35 }, () => request.post('/mcp', {
		headers,
		data: { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: {
			name: 'proposer_mise', arguments: { souvenir: 'plastique', motif: 'Préserver les océans.' }
		} }
	})));
	expect(proposals.some((res) => res.status() === 429)).toBe(true);
	const decisions = await Promise.all(Array.from({ length: 31 }, () => request.post(
		'/api/cabinet/propositions/00000000-0000-4000-8000-000000000000', {
			headers: { origin }, data: { decision: 'refuser', empreinte: 'f'.repeat(64) }
		}
	)));
	expect(decisions.some((res) => res.status() === 429)).toBe(true);

	const reads = await Promise.all(Array.from({ length: 91 }, () => request.post('/mcp', {
		headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': legacy },
		data: { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'consulter_registre', arguments: {} } }
	})));
	expect(reads.some((res) => res.status() === 429)).toBe(true);
	const polls = await Promise.all(Array.from({ length: 91 }, () => request.get('/api/cabinet')));
	expect(polls.some((res) => res.status() === 429)).toBe(true);
	const visits = await Promise.all(Array.from({ length: 40 }, () => request.post('/api/cabinet', { headers: { origin } })));
	expect(visits.some((res) => res.status() === 429)).toBe(true);
});
