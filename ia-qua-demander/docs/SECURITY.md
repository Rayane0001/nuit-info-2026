# Sécurité — modèle de menaces

Principe : **le modèle n'est jamais l'autorité.** Le musée n'a pas de comptes : une approbation prouve la **possession du cookie du Cabinet** créé dans ce navigateur, pas la présence d'un humain. Le détenteur du cookie du Cabinet approuve ; personne d'autre. Tout ce qui compte (qui approuve, quoi, quand, combien) est décidé par le serveur ; le texte que lit ou écrit l'IA n'est que de la donnée. Nous revendiquons une défense en profondeur, pas une immunité.

> Tests : **U** = `tests/unit/cabinet.test.ts` (Vitest, vraie migration sur `node:sqlite`), **E** = `tests/e2e/mcp.e2e.ts`, **C** = `tests/e2e/cabinet.e2e.ts` (Playwright contre la prévisualisation locale), **H** = `docs/evidence/controles-http.txt` (curl). Exécutés le 4 déc. 2026 vers 05:55 sur `522bb34` : Vitest 139/139 (dont 21 dans **U** et 2 dans `tests/unit/http.test.ts`) ; Playwright, un seul worker et sans nouvel essai : **C** 2/2, **E** 8/8, `tests/e2e/porte.e2e.ts` 2/2 ; suite complète 53 réussis + 1 échec intermittent (roulette mobile du casino 3D, réussit seule ici comme sur `main` a61b66d).

## Actifs et frontières

- **Actifs** : le registre public des mises (intégrité, une seule voix par jeton) ; le droit d'approuver d'une personne ; la disponibilité du site.
- **Acteurs** : la personne (navigateur, cookie propriétaire) ; son IA (client MCP, billet) ; un tiers sur Internet (ni billet ni cookie) ; une page malveillante ouverte dans le navigateur de la personne ; un texte piégé lu par l'IA.
- **Frontières** : `/mcp` (client MCP → serveur), `/api/cabinet/**` (navigateur → serveur), D1 (serveur seul).

## Menaces → contrôles

| # | Menace | Contrôle | Appliqué où | Test |
|---|---|---|---|---|
| T1 | **Injection de prompt indirecte** (OWASP LLM01) : un cartel ordonne à l'IA de miser sans demander | L'IA ne peut que *proposer* ; aucune mise sans approbation humaine ; le texte d'exposition est servi dans le champ `donnees_non_fiables` | `proposer_mise`, `src/server/collection.ts` | U « serves the injection cartel as data and leaves the suggested action pending » ; E « proposal stays pending when the visitor has not approved » ; `evidence/client-scripte.txt` (client qui obéit → `en_attente`) |
| T2 | **Agence excessive** (OWASP LLM06) : l'IA approuve la visite qu'on lui a confiée | Aucun outil MCP n'approuve ; approbation = cookie du Cabinet de *cette* visite, comparé à temps constant ; le billet seul ne suffit jamais (limite : voir « Risques résiduels », auto-approbation d'une visite que l'agent ouvre lui-même) | `src/security/cabinet.ts`, `POST /api/cabinet/propositions/{id}` | U « rejects an owner cookie from a different visit », « rejects expired owner cookies and MCP billets » ; H : sans cookie → 401 |
| T3 | **Contournement de MCP** : l'IA appelle `/api/mises` avec son billet | `placeMise` refuse 403 tout billet `ia` sans approbation | `src/lib/server/db.ts` | U « rejects direct IA mises through the public route » ; H → 403 |
| T4 | **Rejeu / double approbation** (deux onglets) | `UPDATE … WHERE statut='en_attente' AND expires_at>?` atomique, écrit en lot avec la mise | `src/security/proposals.ts` | U « rejects a replay with 409 », « commits exactly one mise when two approvals race », « rolls back approval when the ledger insert fails » ; H rejeu → 409 |
| T5 | **Substitution d'action** : approuver A, exécuter B | Empreinte SHA-256(`billet|jeton|souvenir|id`) affichée et renvoyée : une **liaison à l'action**, pas une signature (pas de clé secrète ; elle prouve « c'est bien cette action », l'autorisation vient du cookie) | idem | U « rejects a modified fingerprint » ; H → 403 |
| T6 | **Approbation périmée** | Expiration 3 min (410) ; revalidation avant `placeMise`, sinon `caduque` avec raison | idem + `src/lib/clock.ts` | U « returns 410 at expiry… », « rejects approval if the database clock already crossed expiry », « marks a memory erased after proposing as caduque » |
| T7 | **CSRF / page tierce** qui poste une décision | Cookie SameSite=Strict, `Path=/api/cabinet` ; `Origin` identique et JSON exigés | `src/security/http.ts` | U « requires a same-origin JSON decision » ; H Origin étranger → 403 |
| T8 | **DNS rebinding** contre `/mcp` | 403 si `Origin` présent et différent de l'origine de la requête (spec 2026-07-28 : « MUST validate the Origin header… MUST respond with HTTP 403 ») ; avant ce travail, `Origin: http://evil.example` → 200 sur 13295be. **Limite trouvée par la revue r3 (faible)** : l'origine attendue est déduite de `Host`, donc une page de rebinding dont `Host` et `Origin` valent tous deux `evil.example` passait (200). Impact réduit : `/mcp` ne porte aucun identifiant implicite (pas de cookie). **Corrigé** : `checkHost` n'accepte que `localhost`, `127.0.0.1` et les noms exacts de `ALLOWED_HOSTS` (`wrangler.jsonc`), sur `/mcp` comme sur `/api/cabinet/**`, avant toute vérification d'Origin | `src/server/transport.ts`, `src/security/http.ts` | U `tests/unit/http.test.ts` « refuses an unlisted hostname even when the Origin matches it or is absent » ; E « rejects invalid MCP requests, origins and oversized bodies » ; H → 403 |
| T9 | **Inondation** | `RL_BILLETS` (visites), `RL_MISES` (propositions, décisions, lectures sous clé séparée) ; une proposition en attente par jeton (index unique) ; corps ≤ 16 384 octets | `src/lib/server/db.ts` `limit`, `src/security/http.ts` | U « reserves the lowest free jeton and rejects a fourth concurrent proposal » ; E « flood, last… », corps trop gros |
| T10 | **Injection dans l'interface** via le `motif` | ≤ 280 caractères, caractères de contrôle et de mise en forme retirés, rendu en texte (jamais `{@html}`), étiqueté « message de l'IA, non vérifié » | `src/security/proposals.ts`, `src/ui/Propositions.svelte` | U « strips control and formatting characters from the motif » ; C (motif injecté affiché comme texte) |
| T11 | **Vol du secret propriétaire** en base | Seul SHA-256(secret de 32 octets) est stocké ; cookie HttpOnly, 2 h | `src/security/cabinet.ts` | U « treats a fresh browser as empty and rejects invalid credentials » |
| T12 | **Fuite d'information** par les erreurs | Messages courts en français, sans pile | adaptateurs | E (codes et messages des requêtes invalides) |
| T13 | **Outils trop puissants** (SQL, fichiers, shell, URL) | Liste blanche d'opérations métier | `src/server/museum.ts` | E « negotiates MCP and lists five tools… » (exactement 5) |
| T14 | **Annotations mensongères** | Simples indices (« clients MUST consider tool annotations to be untrusted ») ; la sécurité n'en dépend pas | — | — |

## Preuves exécutées par la revue adverse r5

Revue exécutée contre `522bb34` (D1 locale **neuve**, migrations 0001–0003, une prévisualisation), verdict **APPROUVÉ** :

- **Horloge (F2)** : une visite neuve a `startedAt: null` et 7/7 souvenirs visibles. 10 `initialize` Bearer concurrents fixent `ai_started_at` une seule fois (même valeur en D1 et dans `GET`). Un billet passé en argument démarre aussi l'horloge. Visite expirée : 410 sur MCP, 401 sur `GET`.
- **Bearer (F5)** : Bearer seul accepté ; Bearer A + argument B → « Les billets fournis ne correspondent pas. » ; Bearer mal formé 401, inconnu 404. Le journal enregistre `lire_cartel` et `consulter_registre` sans aucun identifiant ; le journal du serveur ne contient que des identifiants de propositions.
- **Migration 0003** : s'applique proprement ; 16 approbations parallèles → une 200, quinze 409, une seule ligne `ia` dans `mises` ; la revalidation précède toujours l'`UPDATE` gardé.
- **Limites (F7)** : `initialize`, `tools/list`, 48 lectures du Cabinet et 6 outils → aucun 429. Abus : 429 au-delà d'environ 90 lectures par minute et de 30 propositions.
- **Porte (F1)** : `porte.e2e.ts` 2/2 ; le Cabinet est dans `DOORS` (`src/lib/world/plan.ts`) ; billet + mise d'un visiteur → 201.
- **Faible, documenté** : quotas par IP partagés entre visites (voir Risques résiduels).

## Preuves exécutées par la revue adverse r3

Revue indépendante exécutée contre `a84a342` (prévisualisation locale, D1 locale), verdict **APPROUVÉ** avec un point moyen à documenter (ci-dessous, risques résiduels) :

- **16 approbations parallèles** de la même proposition : une 200, quinze 409, **une seule** ligne dans `mises`. Course approuver ‖ refuser et approbations concurrentes sur deux jetons : état cohérent. Rejeu : 409. Proposition expirée : 410 (`expiree`). Visite expirée : MCP refusé, `GET` 401. Quatrième proposition : 409.
- Décision : sans cookie 401 ; cookie d'un autre visiteur 403 ; billet A + secret B 401 ; cookie réduit au billet 401 ; Origin `evil`/`null`/absent 403 ; `text/plain` 403 ; empreinte fausse 403 ; champ en trop 403.
- `POST /api/mises` avec billet IA : 403. Cartel piégé puis `proposer_mise` : proposition en attente seulement, registre inchangé.
- Motif de 281 caractères refusé ; motif fait uniquement de caractères de contrôle refusé ; `<script>` et `<img onerror>` stockés comme texte et affichés échappés dans `/cabinet` (Chromium : 0 élément injecté, 0 dialogue, 0 erreur console).
- `/mcp` : Origin `evil`/`null` 403 ; corps de 20 Ko → 413. `GET /api/cabinet` sans cookie : 204 ; le visiteur B ne voit jamais les données de A.

## Dépendances (`npm audit`, 4 déc. 2026)

`npm audit` : 5 alertes **hautes**, une seule cause : `ws` 8.0.0–8.22.2 (GHSA-37g9-w4hg-h9qr, déni de service par réponses pong illimitées), tiré par `wrangler` → `miniflare` et `@sveltejs/adapter-cloudflare` → `@cloudflare/vite-plugin`. `npm audit --omit=dev` : **0**. Ce sont des outils de développement et de prévisualisation locale, absents du Worker déployé. Aucune mise à jour forcée (`npm audit fix --force`) à la veille du rendu : à traiter en montant `wrangler` après l'événement.

## Correspondance OWASP

- **LLM01:2025 Prompt Injection** — https://genai.owasp.org/llmrisk/llm01-prompt-injection/ : nous appliquons « privilege control and least privilege », « require human approval for high-risk actions » et « segregate and identify external content » (T1, T2, T13).
- **LLM06:2025 Excessive Agency** — https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ : « minimize extensions », « avoid open-ended extensions », « require user approval », « complete mediation » (T2, T3, T13).
- **OWASP MCP Top 10** (projet réel, en bêta selon sa feuille de route) — https://owasp.org/www-project-mcp-top-10/ : MCP02 élévation de privilèges par dérive de portée (T2, T3), MCP03 empoisonnement d'outil (T14), MCP05 injection de commande (T13), MCP06 injection de prompt par contenu (T1), MCP07 authentification/autorisation insuffisantes (T2, T7, section suivante), MCP08 absence d'audit (journal d'activité par billet, 50 dernières entrées), MCP10 sur-partage de contexte (le billet ne donne accès qu'à sa visite).

## Pourquoi pas d'OAuth ici, et la voie de production

La spécification dit : « Authorization is **OPTIONAL** for MCP implementations » (https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). Le musée n'a pas de comptes par conception et aucun serveur d'autorisation n'est provisionné cette nuit. Nous avons donc choisi une **capacité bornée** (billet : une visite, 2 h, lecture + propositions) et une **séparation des droits** (le billet propose, seul le cookie du Cabinet approuve), plutôt qu'un OAuth incomplet. Ce n'est pas une preuve de présence humaine : voir « Risques résiduels ».

Voie de production :
1. Serveur d'autorisation OAuth 2.1 sur Workers avec **`@cloudflare/workers-oauth-provider`** (https://github.com/cloudflare/workers-oauth-provider) : métadonnées RFC 8414/9728, PKCE, indicateurs de ressource RFC 8707, Client ID Metadata Documents ; jetons stockés hachés dans KV.
2. `/mcp` devient serveur de ressources : `401` + `WWW-Authenticate: Bearer resource_metadata=…`, validation de l'**audience** (« MCP servers MUST validate that access tokens were issued specifically for them »), aucun jeton relayé.
3. Portées minimales : `musee:lire`, `musee:proposer` ; **jamais** de portée « approuver » délivrée à un client MCP : l'approbation reste dans le navigateur, derrière la session de la personne.
4. L'enregistrement dynamique (DCR) est déprécié depuis 2026-07-28 : préférer les Client ID Metadata Documents.
5. **Présence humaine** : exiger une vérification WebAuthn avec présence de l'utilisateur (`userPresence`/`userVerification`) au moment d'« Approuver », ce qu'un agent HTTP ne peut pas produire sans authentificateur physique.

## Risques résiduels

- **Quotas par IP partagés (faible, revue r5).** Les limites sont comptées par IP, avec une clé par opération, et partagées par toutes les visites de cette IP : lectures du Cabinet (`cabinet-poll`, 90/min), appels MCP (`cabinet-mcp`, 90/min), propositions (`cabinet-propositions`, 30/min), décisions (`cabinet-decisions`, 30/min) et ouvertures de visite (30/min). Un onglet du Cabinet interroge le serveur toutes les 2 s (30/min). Plusieurs onglets ou plusieurs visiteurs derrière un même NAT peuvent donc recevoir des 429. Correctif prévu : clé IP + billet pour les lectures.
- **« Humain » veut dire « arrivé par la voie visiteur ».** Le registre distingue les mises par leur route : `source 'humain'` = billet créé par `/api/billets` puis `/api/mises` ; `source 'ia'` = proposition approuvée dans le Cabinet. La voie visiteur est publique et scriptable (c'est le musée sans comptes) : un script peut y miser comme un visiteur, dans les limites `RL_BILLETS` / `RL_MISES` et à 3 jetons par billet. Ce qui est garanti : un billet du Cabinet ne peut pas passer par cette voie (403).
- **Pas de preuve de présence humaine (moyen, vérifié par la revue r3).** Sans comptes, rien ne distingue un navigateur humain d'un agent qui parle HTTP lui-même. Un tel agent peut ouvrir **sa propre** visite (`POST /api/cabinet`, en forgeant `Origin`), garder le cookie, proposer puis approuver ses propres propositions : il obtient une mise « IA », exactement comme s'il était un visiteur. Il ne peut **jamais** approuver dans la visite de quelqu'un d'autre (cookie d'une autre visite → 403, billet seul → 401, vérifié). Les limites `RL_BILLETS` / `RL_MISES` et les 3 jetons par billet bornent l'effet. Voie de sortie : comptes OAuth 2.1 et WebAuthn (présence de l'utilisateur), ci-dessus.
- Le billet est un jeton au porteur : qui le lit peut proposer (pas approuver) pendant 2 h.
- Les limites de débit sont par IP et par emplacement Cloudflare : un jury derrière une même IP les partage.
- Une personne peut approuver sans lire : l'interface montre l'action exacte et le motif comme non vérifié, mais la décision reste humaine.
