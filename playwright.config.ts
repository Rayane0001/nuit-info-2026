import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: '.',
	testMatch: ['e2e/*.e2e.ts', 'ia-qua-demander/tests/e2e/*.e2e.ts'],
	timeout: 60_000,
	webServer: { command: 'vite build && npm run preview', port: 4173, reuseExistingServer: !process.env.CI },
	use: { baseURL: 'http://localhost:4173' },
	projects: [
		{ name: 'mobile', testIgnore: '**/mcp.e2e.ts', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
		{ name: 'desktop', testIgnore: '**/mcp.e2e.ts', use: { ...devices['Desktop Chrome'] } },
		// After the visitors: the flood test exhausts the shared localhost rate limit.
		{ name: 'mcp-attacks', testMatch: 'ia-qua-demander/tests/e2e/mcp.e2e.ts', dependencies: ['mobile', 'desktop'], fullyParallel: false }
	]
});
