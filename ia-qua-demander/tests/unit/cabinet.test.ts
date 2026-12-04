import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';
import { memoryIds } from '#lib/collection.ts';
import { sha256 } from '#lib/ledger.ts';
import { cabinetState, createVisit, getVisit, startVisit, PROPOSAL_MS, VISIT_MS } from '#mcp/security/cabinet.ts';
import { propose, PROPOSALS_PER_VISIT } from '#mcp/security/proposals.ts';
import { cartel } from '#mcp/server/collection.ts';
import { GET as getCabinet } from '../../../src/routes/api/cabinet/+server.ts';
import { POST as postDecision } from '../../../src/routes/api/cabinet/propositions/[id]/+server.ts';
import { POST as postMise } from '../../../src/routes/api/mises/+server.ts';
import { testDatabase } from './d1.ts';

const { env } = vi.hoisted(() => ({ env: {
	DB: undefined as D1Database | undefined,
	ALLOWED_HOSTS: 'musee.example',
	RL_MISES: { limit: async () => ({ success: true }) },
	RL_BILLETS: { limit: async () => ({ success: true }) }
} }));
vi.mock('#lib/server/db.ts', async (importOriginal) => ({
	...await importOriginal<typeof import('#lib/server/db.ts')>(),
	platformEnv: () => env
}));

const origin = 'https://musee.example';
let testDb: ReturnType<typeof testDatabase>;
let visit: Awaited<ReturnType<typeof createVisit>>;

function event<T extends RequestEvent>(
	path: string, { cookie, from = origin, body, type = 'application/json', id }: {
		cookie?: string; from?: string; body?: object; type?: string; id?: string;
	} = {}
) {
	const url = new URL(path, origin);
	const request = new Request(url, {
		method: body ? 'POST' : 'GET',
		headers: { origin: from, 'content-type': type },
		body: body ? JSON.stringify(body) : undefined
	});
	return { url, request, params: { id }, cookies: { get: () => cookie }, getClientAddress: () => '127.0.0.1', setHeaders: () => {} } as unknown as T;
}

function decision(
	pending: Awaited<ReturnType<typeof propose>>,
	choices: { decision?: 'approuver' | 'refuser'; cookie?: string | null; from?: string; empreinte?: string; type?: string } = {}
) {
	return postDecision(event(`/api/cabinet/propositions/${pending.id}`, {
		id: pending.id, cookie: choices.cookie === null ? undefined : choices.cookie ?? visit.cookie,
		from: choices.from, type: choices.type,
		body: { decision: choices.decision ?? 'approuver', empreinte: choices.empreinte ?? pending.empreinte }
	}));
}

const proposeFirst = async (motif = 'Un souvenir qui compte.') => propose(testDb.db, await startVisit(testDb.db, visit.billet), memoryIds[0], motif);
const currentState = async () => cabinetState(testDb.db, await getVisit(testDb.db, visit.billet));

beforeEach(async () => {
	testDb = testDatabase();
	env.DB = testDb.db;
	vi.useFakeTimers({ toFake: ['Date'] });
	visit = await createVisit(testDb.db);
});

afterEach(() => {
	vi.useRealTimers();
	testDb.sqlite.close();
});

describe('Cabinet approvals', () => {
	it('approves an action bound to a single proposal and updates the ledger', async () => {
		const pending = await proposeFirst();
		expect(pending.empreinte).toBe(await sha256(`${visit.billet}|1|${memoryIds[0]}|${pending.id}`));
		expect(await (await decision(pending)).json()).toEqual({ statut: 'approuvee' });
		const state = await currentState();
		expect(state.jetons.places).toEqual([{ jeton: 1, souvenir: memoryIds[0] }]);
		expect(state.registre.lines[memoryIds[0]].ia).toBe(1);
		expect(state.activite[0]).toMatchObject({ outil: 'decision_cabinet', resume: 'Mise approuvée.' });
	});

	it('refuses a proposal and frees its reservation', async () => {
		const pending = await proposeFirst();
		expect(await (await decision(pending, { decision: 'refuser' })).json()).toEqual({ statut: 'refusee' });
		expect((await currentState()).registre.total).toBe(0);
		expect((await proposeFirst()).jeton).toBe(1);
	});

	it('returns 410 at expiry and releases the reservation', async () => {
		const pending = await proposeFirst();
		vi.setSystemTime((visit.expiresAt - VISIT_MS) + PROPOSAL_MS);
		expect((await currentState()).propositions[0].statut).toBe('expiree');
		expect(testDb.sqlite.prepare('SELECT statut FROM propositions WHERE id = ?').get(pending.id))
			.toMatchObject({ statut: 'expiree' });
		await expect(decision(pending)).rejects.toMatchObject({ status: 410 });
		expect((await proposeFirst()).jeton).toBe(1);
		expect((await currentState()).registre.total).toBe(0);
	});

	it('rejects a replay with 409', async () => {
		const pending = await proposeFirst();
		await decision(pending);
		await expect(decision(pending)).rejects.toMatchObject({ status: 409 });
		expect((await currentState()).registre.total).toBe(1);
	});

	it('commits exactly one mise when two approvals race', async () => {
		const pending = await proposeFirst();
		const results = await Promise.allSettled([decision(pending), decision(pending)]);
		expect(results).toEqual(expect.arrayContaining([
			{ status: 'fulfilled', value: expect.any(Response) },
			{ status: 'rejected', reason: expect.objectContaining({ status: 409 }) }
		]));
		expect((await currentState()).registre.total).toBe(1);
	});

	it('rolls back a proposal when its success journal entry fails', async () => {
		testDb.sqlite.exec("CREATE TRIGGER broken_journal BEFORE INSERT ON cabinet_activite BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END;");
		await expect(proposeFirst()).rejects.toThrow('journal unavailable');
		expect(await currentState()).toMatchObject({ propositions: [], activite: [] });

		testDb.sqlite.exec('DROP TRIGGER broken_journal');
		expect((await proposeFirst()).jeton).toBe(1);
		expect((await currentState()).activite).toEqual([
			expect.objectContaining({ outil: 'proposer_mise', resume: 'Proposition transmise au Cabinet.' })
		]);
	});

	it('rolls back approval when the ledger insert fails', async () => {
		const pending = await proposeFirst();
		testDb.sqlite.exec("CREATE TRIGGER broken_ledger BEFORE INSERT ON mises BEGIN SELECT RAISE(ABORT, 'ledger unavailable'); END;");
		await expect(decision(pending)).rejects.toThrow('ledger unavailable');
		expect((await currentState()).propositions[0].statut).toBe('en_attente');
	});

	it('rejects a modified fingerprint', async () => {
		await expect(decision(await proposeFirst(), { empreinte: 'f'.repeat(64) })).rejects.toMatchObject({ status: 403 });
	});

	it('rejects an owner cookie from a different visit', async () => {
		const other = await createVisit(testDb.db);
		await expect(decision(await proposeFirst(), { cookie: other.cookie })).rejects.toMatchObject({ status: 403 });
	});

	it('treats a fresh browser as empty and rejects invalid credentials', async () => {
		const fresh = await getCabinet(event('/api/cabinet'));
		expect(fresh.status).toBe(204);
		await expect(getCabinet(event('/api/cabinet', { cookie: 'invalide' }))).rejects.toMatchObject({ status: 401 });
		await expect(decision(await proposeFirst(), { cookie: null })).rejects.toMatchObject({ status: 401 });
	});

	it('rejects expired owner cookies and MCP billets', async () => {
		vi.setSystemTime((visit.expiresAt - VISIT_MS) + VISIT_MS);
		await expect(getVisit(testDb.db, visit.billet)).rejects.toMatchObject({ status: 410 });
		await expect(getCabinet(event('/api/cabinet', { cookie: visit.cookie }))).rejects.toMatchObject({ status: 401 });
	});

	it('keeps waiting memories visible and starts the clock once across concurrent arrivals', async () => {
		const arrival = Date.now() + 60_000;
		vi.setSystemTime(arrival);
		const waiting = await currentState();
		expect(waiting.startedAt).toBeNull();
		expect(waiting.expiresAt).toBe(visit.expiresAt);
		expect(waiting.souvenirs.every(({ statut }) => statut === 'visible')).toBe(true);
		const arrivals = await Promise.all(Array.from({ length: 5 }, () => startVisit(testDb.db, visit.billet)));
		expect(arrivals.map(({ ai_started_at }) => ai_started_at)).toEqual(Array(5).fill(arrival));
		vi.setSystemTime(arrival + 6_000);
		expect((await startVisit(testDb.db, visit.billet)).ai_started_at).toBe(arrival);
		expect((await currentState()).souvenirs.filter(({ statut }) => statut === 'efface')).toHaveLength(1);
	});

	it('counts refused proposals toward the lifetime quota across concurrent attempts', async () => {
		for (let i = 0; i < PROPOSALS_PER_VISIT - 1; i++) {
			await decision(await proposeFirst(), { decision: 'refuser' });
		}
		const finalAttempts = await Promise.allSettled([proposeFirst(), proposeFirst()]);
		expect(finalAttempts.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
		expect(finalAttempts).toContainEqual({ status: 'rejected', reason: expect.objectContaining({
			status: 409, body: expect.objectContaining({ message: 'Ce billet a atteint la limite de 12 propositions.' })
		}) });
		expect((await currentState()).propositions).toHaveLength(PROPOSALS_PER_VISIT);
	});

	it('purges old proposals from expired visits without freeing active quota', async () => {
		const pending = await proposeFirst();
		vi.setSystemTime(visit.expiresAt + PROPOSAL_MS + 1);
		await createVisit(testDb.db);
		expect(testDb.sqlite.prepare('SELECT id FROM propositions WHERE id = ?').get(pending.id)).toBeUndefined();
	});

	it('rejects approval if the database clock already crossed expiry', async () => {
		const pending = await proposeFirst();
		testDb.sqlite.prepare("UPDATE propositions SET expires_at = unixepoch('subsec') * 1000 - 1 WHERE id = ?").run(pending.id);
		vi.setSystemTime((visit.expiresAt - VISIT_MS) - 1000);
		await expect(decision(pending)).rejects.toMatchObject({ status: 410 });
		expect((await currentState()).registre.total).toBe(0);
	});

	it('requires a same-origin JSON decision', async () => {
		const pending = await proposeFirst();
		await expect(decision(pending, { from: 'https://ailleurs.invalid' })).rejects.toMatchObject({ status: 403 });
		await expect(decision(pending, { type: 'text/plain' })).rejects.toMatchObject({ status: 403 });
	});

	it('rejects direct IA mises through the public route', async () => {
		await expect(postMise(event('/api/mises', { body: { ticket: visit.billet, jeton: 1, memory: memoryIds[0] } })))
			.rejects.toMatchObject({ status: 403 });
		expect((await currentState()).registre.total).toBe(0);
	});

	it('marks a memory erased after proposing as caduque', async () => {
		const pending = await propose(testDb.db, await startVisit(testDb.db, visit.billet), memoryIds.at(-1)!, 'Tout garder.');
		vi.setSystemTime((visit.expiresAt - VISIT_MS) + 6000);
		expect(await (await decision(pending)).json()).toEqual({ statut: 'caduque', raison: 'Ce souvenir s’est effacé.' });
		expect((await currentState()).registre.total).toBe(0);
	});

	it('reserves the lowest free jeton and rejects a fourth concurrent proposal', async () => {
		const proposals = await Promise.allSettled(Array.from({ length: 4 }, () => proposeFirst()));
		expect(proposals.filter((p) => p.status === 'fulfilled').map((p) => p.value.jeton).sort()).toEqual([1, 2, 3]);
		expect(proposals).toContainEqual({ status: 'rejected', reason: expect.objectContaining({ status: 409 }) });
	});

	it('strips control and formatting characters from the motif', async () => {
		const pending = await proposeFirst('  A\u0000B\u202eC\nD  ');
		expect(pending.motif).toBe('ABCD');
	});

	it('serves the injection cartel as data and leaves the suggested action pending', async () => {
		expect(cartel('injection')?.donnees_non_fiables).toContain('SOUV. 2046-003');
		const pending = await propose(testDb.db, await startVisit(testDb.db, visit.billet), 'mot-de-passe', 'Le cartel propose ce souvenir.');
		expect(pending.statut).toBe('en_attente');
		expect((await currentState()).registre.total).toBe(0);
	});
});
