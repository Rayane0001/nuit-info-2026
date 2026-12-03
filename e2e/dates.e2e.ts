import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test('Faites vos dates: keyboard bets, the ball stops on the true year, five cards reach the bilan', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/hasards/dates?donne=3', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Faites vos dates');
	const spin = page.getByRole('button', { name: 'Rien ne va plus' });
	await expect(spin).toBeEnabled();

	// Deal n° 3 opens on the polio card (2020). The 41 years are one tab stop, walked with the arrows.
	await page.locator('#case-2026').focus();
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Backspace');
	await expect(page.getByRole('button', { name: '2020, déjà écrite, ×40, 1 jeton dessus' })).toBeFocused();
	await page.getByRole('button', { name: /^Passé, Passé, ×2/ }).click();
	await page.getByRole('button', { name: "L'IA a l'année exacte" }).click();
	await page.getByRole('button', { name: /^Futur/ }).click();
	await expect(page.getByText('Vos mises · 3 / 3')).toBeVisible();

	await spin.click();
	const cartel = page.getByRole('article');
	await expect(cartel).toBeFocused();
	await expect(cartel).toContainText("La bille s'arrête sur 2020");
	await expect(cartel).toContainText('×40 → 40');
	await expect(cartel.getByRole('link', { name: 'Source ↗' })).toHaveAttribute('href', /^https:\/\//);

	for (let i = 1; i < 5; i++) {
		await page.getByRole('button', { name: 'Carte suivante' }).click();
		await expect(spin).toBeEnabled();
		await spin.click();
	}
	await expect(page.getByRole('heading', { name: 'Les jeux sont faits.' })).toBeVisible();
	await expect(page.getByText(/elle a eu l'année exacte \d fois sur \d/)).toBeVisible();
	await expect(page.getByText(/Pastille d'honneur : elle est épinglée/)).toBeVisible();
	noErrors();
});

test('the bluff table opens onto the roulette', async ({ page }) => {
	await page.goto('/hasards');
	await page.getByRole('link', { name: /Faites vos dates/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Faites vos dates');
	await expect(page.getByRole('group', { name: /Tapis de la roulette/ }).getByRole('button')).toHaveCount(41 + 8 + 4 + 2);
});
