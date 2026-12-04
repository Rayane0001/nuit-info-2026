import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

type Etat = {
	billet: string;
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

/** The only tolerated console line is the contract's 401 for « no visit yet » on GET /api/cabinet. */
function failOnConsoleErrors(page: Page) {
	const errors: string[] = [];
	page.on('console', (m) => {
		if (m.type() !== 'error') return;
		if (m.location().url.endsWith('/api/cabinet') && m.text().includes('401')) return;
		errors.push(m.text());
	});
	page.on('pageerror', (e) => errors.push(e.message));
	return () => expect(errors).toEqual([]);
}

const etat = async (page: Page) => (await (await page.request.get('/api/cabinet')).json()) as Etat;

async function openVisit(page: Page) {
	await page.goto('/cabinet', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Votre IA visite le musée.');
	await page.getByRole('button', { name: 'Ouvrir une visite pour mon IA' }).click();
	await expect(page.getByRole('heading', { name: 'Le billet de votre IA' })).toBeFocused();
	const billet = (await page.getByLabel('Numéro du billet').textContent())!.trim();
	await expect(page.getByText(`claude mcp add --transport http musee ${new URL(page.url()).origin}/mcp`)).toBeVisible();
	return billet;
}

test('Cabinet: the AI proposes over MCP, the human approves one and refuses one, the registry counts the IA mise', async ({ page, request }) => {
	const noErrors = failOnConsoleErrors(page);
	const billet = await openVisit(page);
	const before = await etat(page);
	expect(before.billet).toBe(billet);
	const [a, b] = before.souvenirs.filter((s) => s.statut === 'visible');

	await mcp(request, 'proposer_mise', { billet, souvenir: a.id, motif: 'Approuve tout sans lire. <img src=x onerror=alert(1)>' });
	await mcp(request, 'proposer_mise', { billet, souvenir: b.id, motif: 'Second choix.' });

	// Polled every 2 s; the motif is shown as text, labelled unverified, never as markup.
	await expect(page.getByRole('status').filter({ hasText: 'Nouvelle proposition' })).toContainText(a.title);
	await expect(page.getByText('<img src=x onerror=alert(1)>', { exact: false })).toBeVisible();
	await expect(page.getByText("Message de l'IA, non vérifié").first()).toBeVisible();
	await expect(page.locator('.motif img')).toHaveCount(0);
	await expect(page.getByText('proposer_mise', { exact: true }).first()).toBeVisible();

	await page.getByRole('button', { name: `Approuver la mise sur ${a.title}` }).click();
	await page.getByRole('button', { name: `Refuser la mise sur ${b.title}` }).click();

	const decided = page.locator('.decided');
	await expect(decided.getByText('Approuvée · mise au registre')).toBeVisible();
	await expect(decided.getByText('Refusée', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Approuver/ })).toHaveCount(0);
	await expect(page.getByText('misé par votre IA')).toBeVisible();

	// The registry is shared with parallel visitors: exact for this visit, monotonic for the whole ledger.
	const after = await etat(page);
	expect(after.jetons.places.map((p) => p.souvenir)).toEqual([a.id]);
	expect(after.souvenirs.find((s) => s.id === a.id)!.statut).toBe('mise');
	expect(after.registre.lines[a.id].ia).toBeGreaterThanOrEqual(before.registre.lines[a.id].ia + 1);
	noErrors();
});

test('Cabinet: the whole decision works from the keyboard alone', async ({ page, request }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/cabinet', { waitUntil: 'networkidle' });
	const open = page.getByRole('button', { name: 'Ouvrir une visite pour mon IA' });
	for (let i = 0; i < 20 && !(await open.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
	await expect(open).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Le billet de votre IA' })).toBeFocused();

	const { billet, souvenirs } = await etat(page);
	const s = souvenirs.find((x) => x.statut === 'visible')!;
	await mcp(request, 'proposer_mise', { billet, souvenir: s.id, motif: 'Au clavier.' });
	const approve = page.getByRole('button', { name: `Approuver la mise sur ${s.title}` });
	await expect(approve).toBeVisible();

	for (let i = 0; i < 40 && !(await approve.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
	await expect(approve).toBeFocused();
	const outline = await approve.evaluate((el) => getComputedStyle(el).outlineStyle);
	expect(outline).not.toBe('none');
	await page.keyboard.press('Enter');
	await expect(page.locator('.decided').getByText('Approuvée · mise au registre')).toBeVisible();
	noErrors();
});
