import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test('Salle des hasards: one call flips the card with its truth', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/hasards', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hasard ou bluff ?');
	await page.getByRole('button', { name: 'Je te crois' }).click();
	await expect(page.getByText(/^(Accident véritable|Bluff)/).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Carte suivante' })).toBeVisible();
	noErrors();
});

test('Récolement: result, rule, replay on a copy, decision written to an intact journal', async ({ page, request }) => {
	const noErrors = failOnConsoleErrors(page);
	const ticket = await (await request.post('/api/billets', { data: {} })).json();
	expect((await request.post('/api/mises', { data: { ticket: ticket.id, jeton: 1, memory: 'toit' } })).ok()).toBe(true);

	await page.goto('/recolement', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText("D'où vient ce chiffre ?");
	await expect(page.getByText(/à vérifier$/).first()).toBeVisible();
	await expect(page.getByText(/^part = mises sur ce souvenir ÷ total des mises = \d+ ÷ \d+ =/)).toBeVisible();

	await expect(page.getByRole('link', { name: '← Retour au musée' }).first()).toBeInViewport();
	await page.getByRole('button', { name: "Lancer l'enquête" }).click();
	await expect(page.getByText('Enquête : une mise a été comptée deux fois. Trouvez-la.')).toBeVisible();

	const suspectButtons = page.getByRole('button', { name: /^Ligne \d+ :/ });
	await expect(suspectButtons.first()).toBeVisible();
	const count = await suspectButtons.count();
	const bySignature = new Map<string, number[]>();
	for (let i = 0; i < count; i++) {
		const name = (await suspectButtons.nth(i).getAttribute('aria-label')) ?? '';
		const afterColon = name.slice(name.indexOf(':') + 1).trim();
		bySignature.set(afterColon, [...(bySignature.get(afterColon) ?? []), i]);
	}
	const copies = [...bySignature.values()].find((indices) => indices.length === 2);
	expect(copies).toBeDefined();
	await suspectButtons.nth(copies![0]).click();
	await expect(page.getByText(/^Incohérence trouvée en \d+ s, 0 fausse piste\.$/)).toBeVisible();

	const compare = page.getByRole('region', { name: /Comparaison avant et après/ });
	await expect(compare.getByRole('columnheader', { name: 'Après correction' })).toBeVisible();

	await page.getByLabel('Motif constaté').selectOption('double-clic');
	await page.getByRole('button', { name: 'Laisser à vérifier' }).click();
	await expect(page.getByRole('main').getByRole('status')).toContainText('Laissée à vérifier');
	await expect(page.getByText(/^Journal intègre : \d+ écritures? chaînées?/)).toBeVisible();
	noErrors();
});

test('an unknown room shows the themed 404', async ({ page }) => {
	const res = await page.goto('/salle-inconnue');
	expect(res?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rien ne va plus.');
});
