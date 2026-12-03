import { expect, type Page } from '@playwright/test';

export function failOnConsoleErrors(page: Page) {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	return () => expect(errors).toEqual([]);
}
