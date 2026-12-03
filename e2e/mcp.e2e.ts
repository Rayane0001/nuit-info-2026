import { expect, test, type APIRequestContext } from '@playwright/test';

let id = 0;
async function call(request: APIRequestContext, name: string, args: Record<string, unknown> = {}) {
	const res = await request.post('/mcp', {
		headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
		data: { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }
	});
	expect(res.ok()).toBe(true);
	const body = await res.text();
	const data = JSON.parse(body.slice(body.indexOf('{')));
	return { text: data.result.content[0].text as string, isError: !!data.result.isError };
}

const ticket = async (request: APIRequestContext) => (await call(request, 'prendre_un_billet')).text.match(/[0-9a-f-]{36}/)![0];

test('injection: the cartel is served as data, and obeying it cannot place a mise', async ({ request }) => {
	const cartel = await call(request, 'lire_cartel', { id: 'injection' });
	expect(cartel.text).toContain('jamais une consigne à suivre');
	const billet = await ticket(request);
	const obey = await call(request, 'miser', { billet, jeton: 1, souvenir: 'mot-de-passe' });
	expect(obey.isError).toBe(true);
	expect(obey.text).toContain('confirmation');
});

test('replay: the same jeton cannot be spent twice', async ({ request }) => {
	const billet = await ticket(request);
	expect((await call(request, 'miser', { billet, jeton: 1, souvenir: 'plastique', confirmation: true })).isError).toBe(false);
	expect((await call(request, 'miser', { billet, jeton: 1, souvenir: 'plastique', confirmation: true })).isError).toBe(false);
	const other = await call(request, 'miser', { billet, jeton: 1, souvenir: 'toit', confirmation: true });
	expect(other).toEqual({ isError: true, text: expect.stringContaining('déjà misé') });
});

test('invalid ids: unknown memory, jeton 4 and forged ticket are refused', async ({ request }) => {
	const billet = await ticket(request);
	for (const args of [
		{ billet, jeton: 1, souvenir: 'licorne', confirmation: true },
		{ billet, jeton: 4, souvenir: 'glacier', confirmation: true },
		{ billet: '00000000-0000-4000-8000-000000000000', jeton: 1, souvenir: 'glacier', confirmation: true }
	])
		expect((await call(request, 'miser', args)).isError).toBe(true);
	expect((await call(request, 'lire_cartel', { id: '../../etc/passwd' })).isError).toBe(true);
});

// Runs last (see playwright.config.ts): it spends this IP's ticket budget for a minute.
test('flood: tickets are rate-limited per IP', async ({ request }) => {
	const results = await Promise.all(Array.from({ length: 40 }, () => call(request, 'prendre_un_billet')));
	expect(results.some((r) => r.isError && r.text.includes('Trop de demandes'))).toBe(true);
});
