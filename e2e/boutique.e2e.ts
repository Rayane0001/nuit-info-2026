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
	await expect(page.getByText('(10,70 kg)')).toBeVisible();
	await page.getByLabel(/Vérifier votre charge/).fill('95');
	await expect(page.getByText(/reste 15 kg de marge/)).toBeVisible();
	await expect(page.getByLabel('Votre pointure')).toHaveCount(0);

	await page.goto('/boutique/chaussettes', { waitUntil: 'networkidle' });
	await expect(page.locator('.hero')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
	await page.locator('input[name="coloris-chaussettes"][value="8795951"]').check({ force: true });
	await expect(page.locator('.hero')).toHaveCSS('background-color', 'rgb(44, 43, 46)');
	await page.locator('input[name="coloris-chaussettes"][value="8488911"]').check({ force: true });
	await expect(page.locator('.hero')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
	await page.getByLabel('Votre pointure').selectOption('40');
	await expect(page.getByText(/^Prenez le 39\/42/)).toBeVisible();
	await expect(page.getByText(/la donnée source ne se recoupe pas/)).toBeVisible();
	await page.getByRole('button', { name: 'Contraste élevé' }).click();
	await expect(page.getByRole('button', { name: 'Contraste élevé' })).toHaveAttribute('aria-pressed', 'true');
});

test('pasting any Decathlon JSON on /boutique generates a live chameleon page with zero code', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/boutique', { waitUntil: 'networkidle' });
	await page.getByText(/Tester la généralisation/).click();
	const sample = JSON.stringify({
		webLabel: 'GOURDE TRAIL 500 ML',
		natureLabel: 'GOURDE',
		parentProductNatureLabel: 'ACCESSOIRE',
		catchline: 'Hydratation légère pour vos sorties.',
		designedFor: 'les coureurs qui veulent voyager léger.',
		communicationWeight: '0.08 kg',
		guarantee: '2\nans',
		reviews: { notation: 4.7, count: 42 },
		models: [{ modelId: 'm1', webLabel: 'Gourde bleue', colors: [{ colorLabel: 'Bleu', colorHexa: '#1e4d8c' }], medias: { images: { product: [] } }, skus: [{ size: '500ml', availability: true, price: 9.99 }] }],
		productBenefits: [{ productBenefitLabel: 'Légèreté', productBenefitValue: '80 g à vide.' }],
		functionalities: [],
		structurationValues: [{ structurationTypeLabel: 'volume', structurationValueLabel: '500 ml' }],
		usageRestriction: 'Ne pas verser de liquide bouillant.'
	});
	await page.getByLabel(/Ou coller le JSON ici/).fill(sample);
	await page.getByRole('button', { name: 'Générer la fiche caméléon' }).click();
	await expect(page.getByRole('heading', { name: 'GOURDE TRAIL 500 ML' })).toBeVisible();
	await expect(page.getByText('Ne pas verser de liquide bouillant.', { exact: true })).toBeVisible();
	noErrors();
});
