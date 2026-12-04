import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
// Agents' worktrees under .claude/ hold old copies of the tests: never part of the suite.
const copies = '**/.claude/**';

export default defineConfig({
	testDir: '.',
	testMatch: ['e2e/*.e2e.ts', 'ia-qua-demander/tests/e2e/*.e2e.ts'],
	timeout: 60_000,
	// One retry: a 3D room test that loses the keyboard to a parallel window is reported as flaky, not rerun by hand.
	retries: 1,
	webServer: {
		command: `vite build && wrangler d1 migrations apply inventaire --local && wrangler dev .svelte-kit/cloudflare/_worker.js --local --port ${port}`,
		port,
		reuseExistingServer: !process.env.CI
	},
	// The 3D rooms on the real GPU: software WebGL draws them at 8 frames a second and the suite takes five times longer.
	use: { baseURL: `http://localhost:${port}`, launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl'] } },
	projects: [
		{ name: 'mobile', testIgnore: ['**/mcp.e2e.ts', copies], use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
		{ name: 'desktop', testIgnore: ['**/mcp.e2e.ts', copies], use: { ...devices['Desktop Chrome'] } },
		// After the visitors: the flood test exhausts the shared localhost rate limit.
		{ name: 'mcp-attacks', testMatch: 'ia-qua-demander/tests/e2e/mcp.e2e.ts', testIgnore: copies, dependencies: ['mobile', 'desktop'], fullyParallel: false }
	]
});
