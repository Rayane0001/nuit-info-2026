import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	timeout: 60_000,
	// One retry: a 3D room test that loses the keyboard to a parallel window is reported as flaky, not rerun by hand.
	retries: 1,
	webServer: { command: 'npm run build && npm run preview', port: 4173, reuseExistingServer: !process.env.CI },
	// The 3D rooms on the real GPU: software WebGL draws them at 8 frames a second and the suite takes five times longer.
	use: { baseURL: 'http://localhost:4173', launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl'] } },
	projects: [
		{ name: 'mobile', testIgnore: /mcp/, use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
		{ name: 'desktop', testIgnore: /mcp/, use: { ...devices['Desktop Chrome'] } },
		// After the visitors: the flood test exhausts the shared localhost rate limit.
		{ name: 'mcp-attacks', testMatch: /mcp\.e2e\.ts/, dependencies: ['mobile', 'desktop'], fullyParallel: false }
	]
});
