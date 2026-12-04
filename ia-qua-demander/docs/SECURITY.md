# Sécurité — modèle de menaces

Principe : **le modèle n'est jamais l'autorité.** Tout ce qui compte (qui approuve, quoi, quand, combien) est décidé par le serveur ; le texte que lit ou écrit l'IA n'est que de la donnée. Nous revendiquons une défense en profondeur, pas une immunité.

> Marqueur `⟨phase 2⟩` : nom de test ou mesure à confirmer sur le code fusionné. Rien ici n'est annoncé comme testé tant que le test n'a pas tourné.

## Actifs et frontières

- **Actifs** : le registre public des mises (intégrité, une seule voix par jeton) ; le droit d'approuver d'une personne ; la disponibilité du site.
- **Acteurs** : la personne (navigateur, cookie propriétaire) ; son IA (client MCP, billet) ; un tiers sur Internet (ni billet ni cookie) ; une page malveillante ouverte dans le navigateur de la personne ; un texte piégé lu par l'IA.
- **Frontières** : `/mcp` (client MCP → serveur), `/api/cabinet/**` (navigateur → serveur), D1 (serveur seul).

## Menaces → contrôles

| # | Menace | Contrôle | Appliqué où | Test |
|---|---|---|---|---|
| T1 | **Injection de prompt indirecte** (OWASP LLM01) : un cartel ordonne à l'IA de miser sans demander | L'IA ne peut que *proposer* ; aucune mise sans approbation humaine ; texte d'exposition servi dans un champ marqué « donnée non fiable » | `proposer_mise` + `src/security/` | unitaire « suivre le cartel ne produit qu'une proposition » ; `demos/client-scripte.mjs` `⟨phase 2⟩` |
| T2 | **Agence excessive** (OWASP LLM06) : l'IA approuve elle-même | Aucun outil MCP n'approuve ; approbation = cookie propriétaire du billet, comparaison à temps constant | `POST /api/cabinet/propositions/{id}` | 401 sans cookie, 403 cookie d'une autre visite `⟨phase 2⟩` |
| T3 | **Contournement de MCP** : l'IA appelle `/api/mises` en HTTP avec son billet | `/api/mises` refuse 403 tout billet source `ia` | `src/routes/api/mises` | unitaire 403 `⟨phase 2⟩` |
| T4 | **Rejeu / double approbation** (dont deux onglets simultanés) | `UPDATE … WHERE statut='en_attente' AND expires_at>?` atomique : une seule décision change une ligne, l'autre reçoit 409 | `src/security/` approbations | rejeu 409 ; double approbation concurrente → une seule mise `⟨phase 2⟩` |
| T5 | **Substitution d'action** : approuver A, exécuter B | Empreinte SHA-256(`billet|jeton|souvenir|id`) affichée et renvoyée ; refus si différente | idem | empreinte modifiée → refus `⟨phase 2⟩` |
| T6 | **Approbation périmée** : le souvenir s'est effacé entre-temps | Expiration 3 min (410) ; revalidation du domaine avant `placeMise`, sinon `caduque` avec raison | idem + `src/lib/clock.ts` | expirée 410 ; souvenir effacé → caduque `⟨phase 2⟩` |
| T7 | **CSRF / page tierce** qui poste une décision | Cookie SameSite=Strict + `Origin` identique exigé + `content-type: application/json` | `/api/cabinet/**` | mauvais Origin 403 `⟨phase 2⟩` |
| T8 | **DNS rebinding** contre `/mcp` | Rejet 403 si `Origin` présent et non identique (spec 2026-07-28 : « MUST validate the Origin header… MUST respond with HTTP 403 ») ; état de départ mesuré : `Origin: http://evil.example` → **200** sur 13295be | adaptateur `src/routes/mcp/+server.ts` | e2e Origin `⟨phase 2⟩` |
| T9 | **Inondation** de propositions / décisions / visites | Limites par IP existantes : `RL_MISES` (propositions, décisions), `RL_BILLETS` (visites) ; au plus 3 propositions utiles (une en attente par jeton) ; plafond de taille du corps | `src/lib/server/db.ts` `limit` + adaptateurs | 4e proposition refusée ; flood e2e en dernier `⟨phase 2⟩` |
| T10 | **Injection dans l'interface** via le `motif` de l'IA (XSS, contrôle de caractères) | `motif` ≤ 280 caractères, caractères de contrôle retirés, rendu en texte (jamais `{@html}`), étiqueté « message de l'IA, non vérifié » | `proposer_mise` + `ia-qua-demander/src/ui/` | motif assaini `⟨phase 2⟩` |
| T11 | **Vol du secret propriétaire** en base | Seul SHA-256(secret) est stocké ; cookie HttpOnly, Secure, 2 h | `POST /api/cabinet` | `⟨phase 2⟩` |
| T12 | **Fuite d'information** par les erreurs | Erreurs génériques en français, sans pile | adaptateurs | `⟨phase 2⟩` |
| T13 | **Outils trop puissants** (SQL, fichiers, shell, URL) | Liste blanche d'opérations métier uniquement | `src/server/` | `tools/list` e2e : exactement 5 outils `⟨phase 2⟩` |
| T14 | **Annotations mensongères** | Elles ne sont que des indices (« clients MUST consider tool annotations to be untrusted ») ; la sécurité ne repose pas dessus | — | — |

## Correspondance OWASP

- **LLM01:2025 Prompt Injection** — https://genai.owasp.org/llmrisk/llm01-prompt-injection/ : nous appliquons « privilege control and least privilege », « require human approval for high-risk actions » et « segregate and identify external content » (T1, T2, T13).
- **LLM06:2025 Excessive Agency** — https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ : « minimize extensions », « avoid open-ended extensions », « require user approval », « complete mediation » (T2, T3, T13).
- **OWASP MCP Top 10** (projet réel, en bêta selon sa feuille de route) — https://owasp.org/www-project-mcp-top-10/ : MCP02 élévation de privilèges par dérive de portée (T2, T3), MCP03 empoisonnement d'outil (T14), MCP05 injection de commande (T13), MCP06 injection de prompt par contenu (T1), MCP07 authentification/autorisation insuffisantes (T2, T7, section suivante), MCP08 absence d'audit (journal d'activité par billet, 50 dernières entrées), MCP10 sur-partage de contexte (le billet ne donne accès qu'à sa visite).

## Pourquoi pas d'OAuth ici, et la voie de production

La spécification dit : « Authorization is **OPTIONAL** for MCP implementations » (https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). Le musée n'a pas de comptes par conception et aucun serveur d'autorisation n'est provisionné cette nuit. Nous avons donc choisi une **capacité bornée** (billet : une visite, 2 h, lecture + propositions) et un **second facteur humain** (cookie propriétaire + approbation), plutôt qu'un OAuth incomplet.

Voie de production :
1. Serveur d'autorisation OAuth 2.1 sur Workers avec **`@cloudflare/workers-oauth-provider`** (https://github.com/cloudflare/workers-oauth-provider) : métadonnées RFC 8414/9728, PKCE, indicateurs de ressource RFC 8707, Client ID Metadata Documents ; jetons stockés hachés dans KV.
2. `/mcp` devient serveur de ressources : `401` + `WWW-Authenticate: Bearer resource_metadata=…`, validation de l'**audience** (« MCP servers MUST validate that access tokens were issued specifically for them »), aucun jeton relayé.
3. Portées minimales : `musee:lire`, `musee:proposer` ; **jamais** de portée « approuver » délivrée à un client MCP : l'approbation reste dans le navigateur de la personne.
4. L'enregistrement dynamique (DCR) est déprécié depuis 2026-07-28 : préférer les Client ID Metadata Documents.

## Risques résiduels

- Le billet est un jeton au porteur : qui le lit peut proposer (pas approuver) pendant 2 h.
- Les limites de débit sont par IP et par emplacement Cloudflare : un jury derrière une même IP les partage.
- Une personne peut approuver sans lire : l'interface montre l'action exacte et le motif comme non vérifié, mais la décision reste humaine.
