import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test('3D room: the visitor walks to the roulette, the right year makes the common pile climb', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/hasards');
	await page.getByRole('link', { name: /Entrer dans la salle/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rachetez un souvenir');
	await expect(page.locator('.compteur strong')).toHaveText('6');

	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Aller à la roulette' }).click();
	const spin = page.getByRole('button', { name: 'Rien ne va plus' });
	await expect(spin).toBeEnabled();
	// Deal n° 3 opens on the polio card (2020): one jeton on the exact year, and the AI adds one on its row.
	await page.getByRole('button', { name: /^2020, déjà écrite, ×40/ }).click();
	await spin.click();

	const cartel = page.getByRole('article');
	await expect(cartel).toContainText("La bille s'arrête sur 2020");
	await expect(cartel).toContainText('Pile commune : +46');
	await expect(page.locator('.compteur strong')).toHaveText('52');
	await expect(page.getByRole('link', { name: 'Vue simple' })).toHaveAttribute('href', '/hasards/dates');
	noErrors();
});

test('3D room: the slot machine deals three discoveries, holds, respins and pays only three true accidents', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Machine à sous' }).click();
	await page.getByRole('button', { name: 'Tirer le levier' }).click();
	await expect(page.locator('.compteur strong')).toHaveText('5');
	// A coup in progress keeps the visitor at the table.
	await expect(page.getByRole('button', { name: 'Roulette des dates' })).toBeDisabled();
	const hold = page.getByRole('button', { name: /^Gard/ });
	await expect(hold).toHaveCount(3);
	const kept = await page.locator('.ligne strong').first().textContent();
	await hold.first().click();
	await expect(hold.first()).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Relancer les autres' }).click();

	const cartel = page.getByRole('article');
	await expect(cartel.locator('.ligne li')).toHaveCount(3);
	await expect(cartel.locator('.ligne strong').first()).toHaveText(kept!);
	await expect(cartel.getByRole('link', { name: 'Source ↗' })).toHaveCount(3);
	const jackpot = (await cartel.locator('.ligne li.vrai').count()) === 3;
	await expect(cartel).toContainText(jackpot ? 'Pile commune : +4' : 'Pile commune : −1');
	await expect(page.locator('.compteur strong')).toHaveText(jackpot ? '10' : '5');
	await expect(page.getByText('Coup 2 / 5')).toBeVisible();
	noErrors();
});

test('3D room: the race finishes in the order of the dates, and five coups end the deal', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Course des paris' }).click();
	const start = page.getByRole('button', { name: 'Départ', exact: true });
	for (let coup = 1; coup <= 5; coup++) {
		await expect(start).toBeEnabled();
		await page.getByRole('button', { name: /^Couloir 1,/ }).click();
		await page.getByRole('button', { name: /^Couloir 2,/ }).click();
		await expect(page.getByText('Votre mise · tiercé ×6')).toBeVisible();
		await start.click();
		const years = (await page.getByRole('article').locator('.couloirs .mono:not(a)').allTextContents()).map((t) => Number(t.match(/\d{4}/)![0]));
		expect(years).toHaveLength(3);
		expect(years).toEqual([...years].sort((a, b) => a - b));
		if (coup < 5 && (await page.getByRole('button', { name: 'Coup suivant' }).count())) await page.getByRole('button', { name: 'Coup suivant' }).click();
		else break;
	}
	await expect(page.getByRole('heading', { name: /Dette réglée\.|Les jeux sont faits\./ })).toBeVisible();
	await page.getByRole('button', { name: 'Nouvelle donne' }).click();
	await expect(page.locator('.compteur strong')).toHaveText('6');
	await expect(page.getByText('Coup 1 / 5')).toBeVisible();
	noErrors();
});

test('3D room: the visitor walks with the keyboard, sits at the table in reach, leaves it and changes view', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/casino?donne=3', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Entrer dans la salle' }).click();
	const view = page.getByRole('button', { name: /^Changer de vue/ });
	await expect(view).toHaveText('1re personne');
	// With a mouse, entering the room takes it: looking around needs no click. A touch screen has none to take.
	const mouse = await page.evaluate(() => matchMedia('(pointer: fine)').matches);
	const taken = () => page.evaluate(() => document.pointerLockElement?.tagName ?? null);
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	// The pawn starts facing the roulette: walking forward brings it within reach.
	const prompt = page.getByRole('button', { name: /Jouer : Roulette des dates/ });
	await expect(prompt).toHaveCount(0);
	await page.keyboard.down('KeyW');
	await expect(prompt).toBeVisible();
	await page.keyboard.up('KeyW');

	await page.keyboard.press('KeyE');
	const leave = page.getByRole('button', { name: /^Quitter la table/ });
	await expect(leave).toBeVisible();
	// At a table the cursor comes back, for the machine and the page.
	await expect.poll(taken).toBe(null);
	await expect(page.getByRole('button', { name: 'Rien ne va plus' })).toBeVisible();
	// At a table the walking keys do nothing: only Échap or the button leaves it.
	await page.keyboard.press('KeyS');
	await expect(leave).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(prompt).toBeVisible();
	await expect.poll(taken).toBe(mouse ? 'CANVAS' : null);

	await page.keyboard.press('KeyV');
	await expect(view).toHaveText('3e personne');
	await page.keyboard.press('KeyV');
	await expect(view).toHaveText("Vue d'ensemble");
	await expect.poll(taken).toBe(null);
	noErrors();
});
