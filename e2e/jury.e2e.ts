import { expect, test, type Page } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('bande-annonce', '1'));
});

/** Places all 8 cards in the first gap, whatever their date, with the mouse or the keyboard. */
async function inventory(page: Page, keyboard = false) {
	const registre = page.locator('details.registre');
	if ((await registre.getAttribute('open')) === null) {
		const summary = registre.locator('summary');
		if (keyboard) {
			await summary.focus();
			await page.keyboard.press('Enter');
		} else await summary.click();
		await expect(registre).toHaveAttribute('open', '');
	}
	for (let i = 1; i <= 8; i++) {
		await expect(page.getByText(new RegExp(`^Objet ${i} / 8$`))).toBeVisible();
		const gap = page.getByRole('button', { name: /^Placer entre/ }).first();
		await expect(gap).toHaveAttribute('aria-disabled', 'false');
		if (keyboard) {
			await gap.focus();
			await page.keyboard.press('Enter');
		} else await gap.click();
		await expect(page.getByText(/^(Bien inventorié|Mal inventorié — c'était en \d{4})$/).first()).toBeVisible();
	}
	await expect(page.getByRole('heading', { name: /^Inventaire terminé : \d \/ 8 bien placés$/ })).toBeVisible();
}

test('jury path: entrance → inventory of 8 objects → line → three jetons → ending with rank, share and registry', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inventaire avant oubli');
	await page.getByRole('button', { name: /Faites l'inventaire avant l'oubli/ }).click();
	await expect(page.locator('#exposition')).toBeInViewport();

	await inventory(page);
	await page.getByRole('button', { name: /Passer la ligne/ }).click();
	await page.locator('#souvenirs').scrollIntoViewIfNeeded();
	await expect(page.getByRole('region', { name: 'Comment jouer' })).toBeVisible();
	await page.getByRole('button', { name: 'Compris' }).click();
	const stake = page.getByRole('button', { name: /^Miser un jeton sur/ }).first();
	for (let i = 0; i < 3; i++) await stake.click();

	await expect(page.getByRole('heading', { name: /^Il reste \d+ Nuits à écrire\.$/ })).toBeVisible();
	await expect(page.locator('.sceau')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Partager mon inventaire' })).toBeVisible();
	await expect(page.getByText(/mises? au registre/)).toBeVisible();
	await expect(page.getByText(/^Passeport · 1 \/ 4 tampons$/)).toBeVisible();
	for (const door of ['Salle des hasards heureux', 'Récolement', 'Boutique du musée']) await expect(page.getByRole('link', { name: door })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Salle des hasards heureux' })).toHaveAttribute('href', '/casino');
	noErrors();
});

test('back from the casino, the visitor finds their ticket and the memory bought back at the tables', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.addInitScript(() => {
		localStorage.setItem('bande-annonce', '1');
		localStorage.setItem('pastille-hasards', '1');
		localStorage.setItem('souvenir-rachete', 'toit');
		sessionStorage.setItem('visite', JSON.stringify({ alive: ['toit'], jetons: { toit: 3 }, results: [true, true, false, true, true, true, false, true], ticket: null }));
	});
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { name: 'Il reste 19 Nuits à écrire.' })).toBeVisible();
	const billet = page.getByRole('article', { name: 'Votre billet' });
	await expect(billet.getByText(/^Souvenir racheté aux tables · SOUV\. 2046-004/)).toBeVisible();
	await expect(billet.getByText("Pastille d'honneur · Salle des hasards heureux")).toBeVisible();
	await page.getByRole('link', { name: 'Salle des hasards heureux' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rachetez un souvenir');
	await page.getByRole('link', { name: '← Couloir' }).click();
	await expect(page.getByRole('heading', { name: 'Il reste 19 Nuits à écrire.' })).toBeVisible();
	noErrors();
});

test('a judge who does nothing reaches an ending', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.clock.install();
	await page.goto('/', { waitUntil: 'networkidle' });
	// Step the fake clock so the browser can scroll and fire events between beats; the inventory alone drains 8 × 12 s of ink.
	for (let t = 0; t < 200_000; t += 2000) {
		await page.clock.runFor(2000);
		await page.waitForTimeout(20);
	}
	await expect(page.getByRole('heading', { name: 'Il reste 20 Nuits à écrire.' })).toBeVisible();
	noErrors();
});

test('keyboard only: Enter starts, every gap is operable, then jetons and « Rien ne va plus »', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('button', { name: /Faites l'inventaire avant l'oubli/ })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#exposition')).toBeInViewport();
	await inventory(page, true);
	await expect(page.getByRole('button', { name: /Passer la ligne/ })).toBeFocused();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /^Miser un jeton sur/ }).first().focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /^Rien ne va plus/ }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Il reste 19 Nuits à écrire.' })).toBeVisible();
});
