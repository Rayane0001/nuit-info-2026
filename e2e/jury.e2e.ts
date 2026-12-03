import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('bande-annonce', '1'));
});

test('jury path: entrance → permanent exhibition → line → three jetons → ending with the registry', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inventaire avant oubli');
	await page.getByRole('button', { name: /Faites l'inventaire avant l'oubli/ }).click();
	await expect(page.locator('#exposition')).toBeInViewport();

	await page.locator('#souvenirs').scrollIntoViewIfNeeded();
	const coach = page.getByRole('region', { name: 'Comment jouer' });
	await expect(coach).toContainText('Un jeton protège un souvenir');
	const stake = page.getByRole('button', { name: /Miser un jeton sur « Dernier déchet plastique/ });
	await stake.click();
	await stake.click();
	await expect(coach).toBeHidden();
	await page.getByRole('button', { name: /Miser un jeton sur « Premier glacier/ }).click();

	await expect(page.getByRole('heading', { name: 'Il reste 18 Nuits à écrire.' })).toBeVisible();
	await expect(page.getByText(/mises? au registre/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Ajouter au calendrier' })).toHaveAttribute('download', 'inauguration-2046.ics');
	await expect(page.getByText(/^Passeport · 1 \/ 4 tampons$/)).toBeVisible();
	for (const door of ['Salle des hasards heureux', 'Récolement', 'Boutique du musée']) await expect(page.getByRole('link', { name: door })).toBeVisible();
	noErrors();
});

test('a judge who does nothing reaches an ending', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.clock.install();
	await page.goto('/', { waitUntil: 'networkidle' });
	// Step the fake clock so the browser can scroll and fire events between beats.
	for (let t = 0; t < 120_000; t += 2000) {
		await page.clock.runFor(2000);
		await page.waitForTimeout(20);
	}
	await expect(page.getByRole('heading', { name: 'Il reste 20 Nuits à écrire.' })).toBeVisible();
	noErrors();
});

test('keyboard only: « Faites l'inventaire » has focus, Enter starts; jetons and « Rien ne va plus » are reachable', async ({ page }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('button', { name: /Faites l'inventaire avant l'oubli/ })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#exposition')).toBeInViewport();
	await page.locator('#souvenirs').scrollIntoViewIfNeeded();
	await page.getByRole('button', { name: /Miser un jeton sur « Premier glacier/ }).focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Rien ne va plus' }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Il reste 19 Nuits à écrire.' })).toBeVisible();
});
