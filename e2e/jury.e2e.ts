import { expect, test, type Page } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => sessionStorage.setItem('bande-annonce', '1'));
});

/** Opens the written registre beside the 3D world, with the mouse or the keyboard. */
async function openRegistre(page: Page, keyboard = false) {
	const toggle = page.getByRole('button', { name: 'Version texte', exact: true });
	if ((await toggle.getAttribute('aria-expanded')) === 'true') return;
	if (keyboard) {
		await toggle.focus();
		await page.keyboard.press('Enter');
	} else await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

/** Places all 6 cards in the first gap, whatever their date, from the written registre. */
async function inventory(page: Page, keyboard = false) {
	await openRegistre(page, keyboard);
	for (let i = 1; i <= 6; i++) {
		await expect(page.getByText(new RegExp(`^Objet ${i} / 6$`))).toBeVisible();
		const gap = page.getByRole('button', { name: /^Placer entre/ }).first();
		await expect(gap).toHaveAttribute('aria-disabled', 'false');
		if (keyboard) {
			await gap.focus();
			await page.keyboard.press('Enter');
		} else await gap.click();
		await expect(page.getByText(/^(Bien inventorié|Mal inventorié — c'était en \d{4})$/).first()).toBeVisible();
	}
	await expect(page.getByRole('heading', { name: /^Inventaire terminé : \d \/ 6 bien placés$/ })).toBeVisible();
	await page.getByRole('button', { name: 'Version texte', exact: true }).click();
}

test('jury path: the 3D hall → inventory of 8 objects → the pawn walks over the line → three jetons → ending with rank, share and registry', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/', { waitUntil: 'networkidle' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inventaire avant oubli');
	await expect(page.locator('canvas#commencer')).toBeVisible();

	await inventory(page);
	await page.getByRole('button', { name: /Passer la ligne/ }).click();
	await expect(page.getByRole('region', { name: 'Comment jouer' })).toBeVisible({ timeout: 15_000 });
	await page.getByRole('button', { name: 'Compris' }).click();
	await openRegistre(page);
	const stake = page.getByRole('button', { name: /^Miser un jeton sur/ }).first();
	for (let i = 0; i < 3; i++) await stake.click();

	await expect(page.getByRole('heading', { name: /^Il reste \d+ Nuits à écrire\.$/ })).toBeVisible();
	await expect(page.locator('.sceau')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Partager mon inventaire' })).toBeVisible();
	await expect(page.getByText(/jetons? posés? par tous les visiteurs/)).toBeVisible();
	// The result wears the verdict of the Récolement room's controls, run on the real ledger, and leads to the proof.
	await expect(page.getByRole('link', { name: /^Fiable Registre contrôlé : aucun jeton en double/ })).toHaveAttribute('href', '/recolement');
	await expect(page.getByText(/^Passeport · 1 \/ 4 tampons$/)).toBeVisible();
	for (const door of ['Salle des hasards heureux', 'Récolement', 'Boutique du musée']) await expect(page.getByRole('link', { name: door })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Salle des hasards heureux' })).toHaveAttribute('href', '/casino');

	// The ticket is handed over inside the museum: the visit goes on behind it, and the ticket stays one button away.
	await page.getByRole('button', { name: /Continuer la visite/ }).click();
	await expect(page.getByText(/Visite libre/)).toBeVisible();
	await expect(page.getByRole('button', { name: "Rejouer l'inventaire" })).toBeVisible();
	await page.getByRole('button', { name: 'Billet', exact: true }).click();
	await expect(page.locator('.sceau')).toBeVisible();
	noErrors();
});

test('back from the casino, the visitor finds their ticket and the memory bought back at the tables', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.addInitScript(() => {
		sessionStorage.setItem('bande-annonce', '1');
		localStorage.setItem('pastille-hasards', '1');
		localStorage.setItem('souvenir-rachete', 'toit');
		sessionStorage.setItem('visite', JSON.stringify({ alive: ['toit'], jetons: { toit: 3 }, results: [true, true, false, true, true, true], ticket: null }));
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
	// Without WebGL, so the fake clock steps timers rather than thousands of software-rendered frames; the guided visit is the same.
	await page.addInitScript(() => {
		const get = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
			return id === 'webgl2' ? null : get.call(this, id, ...(rest as []));
		} as typeof get;
	});
	await page.goto('/', { waitUntil: 'networkidle' });
	// Step the fake clock so the browser can scroll and fire events between beats; the inventory alone drains 8 × 12 s of ink.
	for (let t = 0; t < 200_000; t += 2000) {
		await page.clock.runFor(2000);
		await page.waitForTimeout(20);
	}
	await expect(page.getByRole('heading', { name: 'Il reste 20 Nuits à écrire.' })).toBeVisible();
	noErrors();
});

test('keyboard only: every gap is operable from the registre, then the line, jetons and « Rien ne va plus »', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/', { waitUntil: 'networkidle' });
	await inventory(page, true);
	await page.getByRole('button', { name: /Passer la ligne/ }).focus();
	await page.keyboard.press('Enter');
	await openRegistre(page, true);
	await page.getByRole('button', { name: /^Miser un jeton sur/ }).first().focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: /^Rien ne va plus/ }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'Il reste 19 Nuits à écrire.' })).toBeVisible();
});

test('the clock waits for « Compris »: no ink runs while the rule is on screen', async ({ page }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	const ink = page.locator('.encre span');
	const start = page.getByRole('button', { name: /Compris, lancer le chrono/ });
	await expect(start).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(ink).toHaveAttribute('style', /scaleX\(1\)/);
	await start.click();
	await expect(ink).not.toHaveAttribute('style', /scaleX\(1\)/);
	await expect(start).toBeHidden();
});

test('the visitor can look through their own eyes: the « Vue » button and V swap the view', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.addInitScript(() => sessionStorage.setItem('bande-annonce', '1'));
	await page.goto('/', { waitUntil: 'networkidle' });
	const vue = page.getByRole('button', { name: 'Vue', exact: true });
	await vue.click();
	await expect(vue).toHaveAttribute('aria-pressed', 'true');
	await page.locator('canvas').focus();
	await page.keyboard.press('KeyV');
	await expect(vue).toHaveAttribute('aria-pressed', 'false');
	noErrors();
});
