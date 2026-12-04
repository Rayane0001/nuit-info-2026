import { expect, it } from 'vitest';
import { checkOrigin } from '#mcp/security/http.ts';

function guard(target: string, origin: string | null, env: object = {}) {
	const request = new Request(target, { headers: origin === null ? {} : { origin } });
	return () => checkOrigin(request, new URL(target), env);
}

it('refuses an unlisted hostname even when the Origin matches it or is absent', () => {
	const target = 'http://ailleurs.invalid:4221';
	expect.assertions(2);
	for (const origin of [target, null]) {
		try {
			guard(target, origin)();
		} catch (cause) {
			expect(cause).toMatchObject({ status: 403, body: { message: 'Hôte refusé.' } });
		}
	}
});

it('allows loopback on arbitrary ports and exact configured public hostnames', () => {
	for (const target of ['http://localhost:4217', 'http://127.0.0.1:39101']) {
		expect(guard(target, target)).not.toThrow();
	}
	const env = { ALLOWED_HOSTS: ' musee.example, AUTRE.EXAMPLE ' };
	expect(guard('https://musee.example', null, env)).not.toThrow();
	expect(guard('https://autre.example', 'https://autre.example', env)).not.toThrow();
	expect(guard('https://musee.example.ailleurs.invalid', null, env)).toThrow(expect.objectContaining({ status: 403 }));
});
