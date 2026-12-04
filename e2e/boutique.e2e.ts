import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

const slugs = readdirSync('src/data/decathlon').map((f) => f.replace(/\.json$/, ''));

test('the shelf lists every product file', async ({ page }) => {
	await page.goto('/boutique');
	for (const slug of slugs) await expect(page.locator(`a[href="/boutique/${slug}"]`)).toBeVisible();
});

for (const slug of slugs) {
	test(`${slug}: page computed from data, explains itself, adapts to the level`, async ({ page }) => {
		const noErrors = failOnConsoleErrors(page);
		await page.goto(`/boutique/${slug}`, { waitUntil: 'networkidle' });
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.getByText('Pourquoi cette mise en page ?').click();
		await expect(page.getByText(/→ fiche (d’atelier|de vestiaire)/)).toBeVisible();
		await page.getByLabel('Je débute').check();
		await expect(page.getByText(/^(Reformulé par une IA|Texte repris tel quel de la fiche)/)).toBeVisible();
		await page.getByRole('button', { name: 'Lecture simple' }).click();
		await expect(page.getByRole('button', { name: 'Lecture simple' })).toHaveAttribute('aria-pressed', 'true');
		noErrors();
	});
}

test('opposite products get opposite tools: height for the bike, shoe size for the socks', async ({ page }) => {
	await page.goto('/boutique/velo-gravel', { waitUntil: 'networkidle' });
	await page.getByLabel('Votre taille, en cm').fill('170');
	await expect(page.getByText(/^Taille S — disponible/)).toBeVisible();
	await expect(page.getByLabel('Votre pointure')).toHaveCount(0);

	await page.goto('/boutique/chaussettes', { waitUntil: 'networkidle' });
	await page.getByLabel('Votre pointure').selectOption('40');
	await expect(page.getByText(/^Prenez le 39\/42/)).toBeVisible();
	await expect(page.getByText(/la donnée source ne se recoupe pas/)).toBeVisible();
});
