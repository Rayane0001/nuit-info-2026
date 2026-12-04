import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);

export default defineConfig({
	testDir: '.',
	testMatch: ['e2e/*.e2e.ts', 'ia-qua-demander/tests/e2e/*.e2e.ts'],
	timeout: 60_000,
	webServer: {
		command: `vite build && wrangler d1 migrations apply inventaire --local && wrangler dev .svelte-kit/cloudflare/_worker.js --local --port ${port}`,
		port,
		reuseExistingServer: !process.env.CI
	},
	use: { baseURL: `http://localhost:${port}` },
	projects: [
		{ name: 'mobile', testIgnore: '**/mcp.e2e.ts', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
		{ name: 'desktop', testIgnore: '**/mcp.e2e.ts', use: { ...devices['Desktop Chrome'] } },
		// After the visitors: the flood test exhausts the shared localhost rate limit.
		{ name: 'mcp-attacks', testMatch: 'ia-qua-demander/tests/e2e/mcp.e2e.ts', dependencies: ['mobile', 'desktop'], fullyParallel: false }
	]
});
