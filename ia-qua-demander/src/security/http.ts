import { error } from '@sveltejs/kit';
import * as z from 'zod/v4';

export const billetSchema = z.uuid();
export const hashSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const cabinetHeaders = {
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
	'x-frame-options': 'DENY',
	'referrer-policy': 'no-referrer'
};

export function bearerBillet(request: Request) {
	const authorization = request.headers.get('authorization');
	if (authorization === null) return undefined;
	const parsed = billetSchema.safeParse(/^Bearer ([^\s]+)$/i.exec(authorization)?.[1]);
	if (!parsed.success) error(401, 'Billet Bearer invalide.');
	return parsed.data;
}

export function checkHost(url: URL, env: object) {
	if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;
	const configured = 'ALLOWED_HOSTS' in env && typeof env.ALLOWED_HOSTS === 'string' ? env.ALLOWED_HOSTS : '';
	if (!configured.split(',').some((host) => host.trim().toLowerCase() === url.hostname)) {
		error(403, 'Hôte refusé.');
	}
}

export function checkOrigin(request: Request, url: URL, env: object, required = false) {
	checkHost(url, env);
	const origin = request.headers.get('origin');
	if ((origin !== null || required) && origin !== url.origin) error(403, 'Origine refusée.');
}

export async function boundedRequest(request: Request, maxBytes: number): Promise<Request> {
	if (Number(request.headers.get('content-length')) > maxBytes) error(413, 'Requête trop volumineuse.');
	if (!request.body) return request;
	const reader = request.body.getReader();
	const bytes = new Uint8Array(maxBytes);
	let length = 0;
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) break;
			if (length + value.byteLength > maxBytes) {
				void reader.cancel().catch(() => undefined);
				error(413, 'Requête trop volumineuse.');
			}
			bytes.set(value, length);
			length += value.byteLength;
		}
	} finally {
		reader.releaseLock();
	}
	return new Request(request, { body: bytes.subarray(0, length) });
}

export function sameHash(left: string, right: string) {
	const a = new TextEncoder().encode(left);
	const b = new TextEncoder().encode(right);
	if (a.length !== b.length) return false;
	// Workers exposes a native timing-safe comparison. The fixed-length loop supports offline Node tests.
	const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual?: (a: Uint8Array, b: Uint8Array) => boolean };
	if (subtle.timingSafeEqual) return subtle.timingSafeEqual(a, b);
	let difference = 0;
	for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
	return difference === 0;
}
