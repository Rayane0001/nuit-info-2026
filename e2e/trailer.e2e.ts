import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './console.ts';

test('first visit shows the trailer, « Passer » closes it onto the museum, reload skips it', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.goto('/', { waitUntil: 'networkidle' });

	const dialog = page.getByRole('dialog', { name: 'Bande-annonce' });
	await expect(dialog).toBeVisible();
	// Once the 3D hall is drawn the trailer is filmed in it: the paper and its drawn corridor step aside.
	await expect(dialog).toHaveClass(/live/);
	await expect(dialog.locator('.stage')).toBeHidden();
	const skip = dialog.getByRole('button', { name: 'Passer' });
	await expect(skip).toBeFocused();

	await skip.click();
	await expect(dialog).toBeHidden();
	await expect(page.locator('#commencer')).toBeFocused();

	await page.reload({ waitUntil: 'networkidle' });
	await expect(dialog).toBeHidden();
	await page.getByRole('button', { name: 'Version texte', exact: true }).click();
	await page.getByRole('button', { name: 'Revoir la bande-annonce' }).click();
	await expect(dialog).toBeVisible();
	noErrors();
});

test('reduced motion shows the title card and « Entrer au musée » immediately', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/', { waitUntil: 'networkidle' });

	const dialog = page.getByRole('dialog', { name: 'Bande-annonce' });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('heading', { name: 'Inventaire avant oubli' })).toBeVisible();
	await expect(dialog.getByText('Remettez chaque objet à sa date.', { exact: true })).toBeVisible();

	const enter = dialog.getByRole('button', { name: 'Entrer au musée' });
	await expect(enter).toBeVisible();
	await enter.click();
	await expect(dialog).toBeHidden();
	await expect(page.locator('#commencer')).toBeFocused();
	noErrors();
});

test('the trailer waits on its title card: only « Entrer au musée » opens the museum', async ({ page }) => {
	await page.clock.install();
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.clock.runFor(30_000);
	const dialog = page.getByRole('dialog', { name: 'Bande-annonce' });
	await expect(dialog.getByRole('button', { name: 'Entrer au musée' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Entrer au musée' }).click();
	await expect(dialog).toBeHidden();
});
