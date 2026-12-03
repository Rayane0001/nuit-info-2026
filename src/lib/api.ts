/** JSON call to our own API; throws the server's French message so the page can show it. */
export async function api<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
	const res = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
	const data = (await res.json().catch(() => ({ message: `Réponse illisible (${res.status}).` }))) as T & { message?: string };
	if (!res.ok) throw new Error(data.message ?? `Erreur ${res.status}.`);
	return data;
}
