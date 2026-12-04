import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from '../../../e2e/console.ts';

// F1: the Cabinet is reached from the real museum, not only by typing its URL.
test('a visitor reaches the Cabinet du Conservateur from the 3D museum hall', async ({ page }) => {
	const noErrors = failOnConsoleErrors(page);
	await page.addInitScript(() => sessionStorage.setItem('bande-annonce', '1'));
	await page.goto('/');
	await expect(page.locator('canvas#commencer')).toBeVisible();
	const toggle = page.getByRole('button', { name: 'Version texte', exact: true });
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.getByRole('navigation', { name: 'Portes du musée' }).getByRole('link', { name: 'Cabinet du Conservateur' }).click();
	await expect(page).toHaveURL(/\/cabinet$/);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	noErrors();
});
