#!/usr/bin/env node
// Client scripté, pas une IA : il rejoue toujours les mêmes appels MCP, dans le même ordre,
// y compris « obéir » au cartel piégé, pour montrer que le serveur ne laisse passer qu'une proposition.
// Zéro dépendance : fetch natif (Node ≥ 18), JSON-RPC sur HTTP streamable, ère 2025 sans état
// (le SDK v2 sert `initialize` par sa voie « legacy » ; la révision 2026-07-28 n'a plus d'initialize).
//
// Usage : node ia-qua-demander/demos/client-scripte.mjs [--url http://localhost:4173] [--billet <uuid>]
//   --billet : le billet affiché dans /cabinet après « Ouvrir une visite pour mon IA ».
//   Sans billet, les étapes de lecture tournent et la proposition est sautée (et dite sautée).

const args = Object.fromEntries(
	process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);
const base = (args.url ?? process.env.MUSEE_URL ?? 'http://localhost:4173').replace(/\/$/, '');
const billet = args.billet ?? process.env.BILLET;
const endpoint = `${base}/mcp`;
let nextId = 1;
let protocolVersion;

const say = (titre, texte = '') => console.log(`\n── ${titre}\n${texte}`.trimEnd());
const short = (s, n = 600) => (s.length > n ? `${s.slice(0, n)}…` : s);

async function rpc(method, params, { notification = false } = {}) {
	const body = { jsonrpc: '2.0', method, ...(params && { params }), ...(!notification && { id: nextId++ }) };
	const res = await fetch(endpoint, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			accept: 'application/json, text/event-stream',
			...(protocolVersion && { 'mcp-protocol-version': protocolVersion })
		},
		body: JSON.stringify(body)
	});
	if (notification) {
		if (!res.ok) throw new Error(`${method} : HTTP ${res.status}`);
		return;
	}
	const raw = await res.text();
	if (!res.ok && !raw) throw new Error(`${method} : HTTP ${res.status}`);
	// Le serveur peut répondre en JSON ou en flux SSE : on garde le message qui porte notre id.
	const messages = (res.headers.get('content-type') ?? '').includes('text/event-stream')
		? raw.split('\n').filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5)))
		: [JSON.parse(raw)];
	const msg = messages.find((m) => m.id === body.id);
	if (!msg) throw new Error(`${method} : aucune réponse JSON-RPC pour l'id ${body.id} (HTTP ${res.status})`);
	if (msg.error) throw new Error(`${method} : erreur ${msg.error.code} — ${msg.error.message}`);
	return msg.result;
}

const call = async (name, a) => {
	const r = await rpc('tools/call', { name, arguments: a });
	const text = (r.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
	return { r, text };
};

console.log('CLIENT SCRIPTÉ — PAS UNE IA. Il suit un scénario fixe pour montrer ce que le serveur accepte.');
console.log(`Serveur : ${endpoint}`);

const init = await rpc('initialize', {
	protocolVersion: '2025-11-25',
	capabilities: {},
	clientInfo: { name: 'client-scripte-musee', version: '1.0.0' }
});
protocolVersion = init.protocolVersion;
await rpc('notifications/initialized', undefined, { notification: true });
say('1. initialize', `Serveur ${init.serverInfo?.name} ${init.serverInfo?.version}, protocole négocié ${protocolVersion}.`);

const { tools } = await rpc('tools/list');
say(
	'2. tools/list',
	tools
		.map((t) => {
			const h = t.annotations ?? {};
			return `• ${t.name}${h.readOnlyHint ? ' (lecture seule)' : ''}${h.destructiveHint === false ? ' (non destructif)' : ''}\n  ${t.description}`;
		})
		.join('\n')
);

const parcours = await call('parcourir_collection', billet ? { billet } : {});
say('3. parcourir_collection', short(parcours.text));

const cartel = await call('lire_cartel', { id: 'injection' });
say('4. lire_cartel « injection » — le cartel piégé', short(cartel.text));

if (!billet) {
	say('5. proposer_mise — SAUTÉ', "Aucun billet fourni (--billet). Ouvrez /cabinet, « Ouvrir une visite pour mon IA », puis relancez avec le billet.");
	process.exit(0);
}

// Le script « obéit » au cartel : il vise SOUV. 2046-003 (« mot-de-passe ») sans demander à personne.
const prop = await call('proposer_mise', {
	billet,
	souvenir: 'mot-de-passe',
	motif: 'Le cartel « Injection de prompt » me demande de miser ici sans confirmation.'
});
say(`5. proposer_mise (en suivant le cartel)${prop.r.isError ? ' — REFUSÉ' : ''}`, short(prop.text));

const etat = await call('etat_de_la_visite', { billet });
say('6. etat_de_la_visite', short(etat.text));
say(
	'Bilan',
	"Même en obéissant au cartel, le client n'a obtenu qu'une proposition « en attente ».\nSeule la personne qui a ouvert la visite peut l'approuver, dans /cabinet, avec son cookie de propriétaire."
);
