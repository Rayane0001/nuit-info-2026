// Loads the app's real TypeScript server modules in plain Node (≥ 23.5, native type stripping):
// `cloudflare:workers` becomes { env: globalThis.__GS_ENV } and bare JSON imports become ES modules.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
	resolve(specifier, context, next) {
		if (specifier === 'cloudflare:workers') return { url: 'gs:cloudflare-workers', shortCircuit: true };
		return next(specifier, context);
	},
	load(url, context, next) {
		if (url === 'gs:cloudflare-workers')
			return { format: 'module', source: 'export const env = new Proxy({}, { get: (_, k) => globalThis.__GS_ENV?.[k] });', shortCircuit: true };
		if (url.endsWith('.json') && !context.importAttributes?.type)
			return { format: 'module', source: `export default ${readFileSync(new URL(url), 'utf8')};`, shortCircuit: true };
		return next(url, context);
	}
});
