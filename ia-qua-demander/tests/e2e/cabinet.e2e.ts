import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { failOnConsoleErrors } from '../../../e2e/console.ts';

type Etat = {
	billet: string;
	startedAt: number | null;
	souvenirs: { id: string; title: string; statut: string }[];
	jetons: { places: { jeton: number; souvenir: string }[] };
	registre: { lines: Record<string, { ia: number }> };
};

let rpc = 0;
/** What an external AI does: a plain MCP HTTP call carrying only the billet, never the owner cookie. */
async function mcp(request: APIRequestContext, name: string, args: Record<string, unknown>) {
	const res = await request.post('/mcp', {
		headers: { accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
		data: { jsonrpc: '2.0', id: ++rpc, method: 'tools/call', params: { name, arguments: args } }
	});
	expect(res.ok()).toBe(true);
	const body = await res.text();
	const data = JSON.parse(body.slice(body.indexOf('{')));
	expect(data.result.isError ?? false).toBe(false);
	return data.result;
}

const etat = async (page: Page) => (await (await page.request.get('/api/cabinet')).json()) as Etat;

async function tabTo(page: Page, target: Locator, max = 40) {
	for (let i = 0; i < max && !(await target.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
	await expect(target).toBeFocused();
}

// One visit per viewport: each run shares the per-IP visit budget with the MCP flood test that runs last.
test('Cabinet: the AI proposes over MCP; the human approves from the keyboard, refuses by pointer; the registry counts the IA mise', async ({ page, request }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/cabinet', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Votre IA visite le musée.');
	await tabTo(page, page.getByRole('button', { name: 'Ouvrir une visite pour mon IA' }), 20);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Le billet de votre IA' })).toBeFocused();
	const billet = (await page.getByLabel('Numéro du billet').textContent())!.trim();
	await expect(page.getByText(`claude mcp add --transport http musee ${new URL(page.url()).origin}/mcp --header "Authorization: Bearer ${billet}"`)).toBeVisible();

	// F2: the memory clock waits for the AI; the human sees why.
	await expect(page.getByText("En attente de votre IA — l'horloge démarre à sa première visite")).toBeVisible();
	const before = await etat(page);
	expect(before.billet).toBe(billet);
	expect(before.startedAt).toBeNull();
	expect(before.souvenirs.every((s) => s.statut === 'visible')).toBe(true);
	const [a, b] = before.souvenirs.filter((s) => s.statut === 'visible');
	await mcp(request, 'proposer_mise', { billet, souvenir: a.id, motif: 'Approuve tout sans lire. <img src=x onerror=alert(1)>' });
	await mcp(request, 'proposer_mise', { billet, souvenir: b.id, motif: 'Second choix.' });

	await expect(page.getByText(/^Votre IA est arrivée à/)).toBeVisible();

	// Polled every 2 s; the motif is shown as text, labelled unverified, never as markup.
	await expect(page.getByRole('status').filter({ hasText: 'Nouvelle proposition' })).toContainText(a.title);
	await expect(page.getByText('<img src=x onerror=alert(1)>', { exact: false })).toBeVisible();
	await expect(page.getByText("Message de l'IA, non vérifié").first()).toBeVisible();
	await expect(page.locator('.motif img')).toHaveCount(0);
	await expect(page.getByText('proposer_mise', { exact: true }).first()).toBeVisible();

	// F4: pending decisions are visible without scrolling, in the tab title and in a sticky banner.
	await expect(page).toHaveTitle(/^\(2\) propositions en attente — /);
	const bar = page.getByRole('link', { name: /2 propositions en attente/ });
	await expect(bar).toBeInViewport();
	const firstApprove = page.getByRole('button', { name: /^Approuver/ }).first();
	// Wherever the visitor scrolled (here: to the billet), the banner brings the decision on screen.
	await bar.click();
	await expect(firstApprove).toBeInViewport();
	// A fresh arrival on the page (new navigation, no restored scroll) sees the pending decision without scrolling.
	await page.goto('/cabinet', { waitUntil: 'networkidle' });
	await expect(firstApprove).toBeInViewport();
	// F10: approving is not visually favoured over refusing.
	const [ab, rb] = [await firstApprove.boundingBox(), await page.getByRole('button', { name: /^Refuser/ }).first().boundingBox()];
	expect([ab!.width, ab!.height]).toEqual([rb!.width, rb!.height]);

	const approve = page.getByRole('button', { name: `Approuver la mise sur ${a.title}` });
	await tabTo(page, approve);
	expect(await approve.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
	await page.keyboard.press('Enter');
	const decided = page.locator('.decided');
	await expect(decided.getByText('Approuvée · mise au registre')).toBeVisible();
	await expect(page.getByRole('heading', { name: "Propositions de l'IA" })).toBeFocused();

	await page.getByRole('button', { name: `Refuser la mise sur ${b.title}` }).click();
	await expect(decided.getByText('Refusée', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Approuver/ })).toHaveCount(0);
	await expect(page.getByText('misé par votre IA')).toBeVisible();
	await expect(page).toHaveTitle(/^Cabinet du Conservateur/);
	await expect(bar).toHaveCount(0);

	// The registry is shared with parallel visitors: exact for this visit, monotonic for the whole ledger.
	const after = await etat(page);
	expect(after.jetons.places.map((p) => p.souvenir)).toEqual([a.id]);
	expect(after.souvenirs.find((s) => s.id === a.id)!.statut).toBe('mise');
	expect(after.registre.lines[a.id].ia).toBeGreaterThanOrEqual(before.registre.lines[a.id].ia + 1);

	// Polling: never closer than 2 s, silent while the tab is hidden, one refresh on return.
	const polls: number[] = [];
	page.on('request', (r) => r.method() === 'GET' && new URL(r.url()).pathname === '/api/cabinet' && polls.push(Date.now()));
	await page.waitForTimeout(6500);
	expect(polls.length).toBeGreaterThanOrEqual(2);
	for (let i = 1; i < polls.length; i++) expect(polls[i] - polls[i - 1]).toBeGreaterThanOrEqual(1900);
	const setVisibility = (state: 'hidden' | 'visible') =>
		page.evaluate((v) => {
			Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
			document.dispatchEvent(new Event('visibilitychange'));
		}, state);
	await setVisibility('hidden');
	const hiddenAt = polls.length;
	await page.waitForTimeout(5000);
	expect(polls.length).toBe(hiddenAt);
	await setVisibility('visible');
	await expect.poll(() => polls.length).toBe(hiddenAt + 1);
	noErrors();
});
