# GreenSkill — rapport sur notre propre code

Skill : [`.claude/skills/greenskill/`](../.claude/skills/greenskill/SKILL.md) · invocation : `/greenskill-analyser` ou « réduis la consommation de src ».
Règle : **pas de gain mesuré et de tests verts, pas de correctif conservé.**

## Passe du 3 décembre 2026 sur `src/`

`node .claude/skills/greenskill/scripts/detect.mjs src` : 8 signalements.

### 1. Correctif conservé — `src/lib/ledger.ts`, `firstBroken` (règle `ts-await-in-loop`)

La vérification d'intégrité du journal du Récolement calculait l'empreinte SHA-256 de chaque écriture l'une après l'autre (`await` dans la boucle), alors que ces empreintes sont indépendantes : seul le chaînage `prev_hash` dépend de l'ordre, et il se vérifie sur les valeurs stockées.

Correctif : `Promise.all(rows.map(entryHash))`, puis un parcours synchrone de la chaîne.

| Mesure (`measure.mjs`, 30 exécutions, 3 d'échauffement, journal de 500 écritures) | Avant | Après |
|---|---|---|
| Médiane | 15,079 ms | 7,089 ms |
| Delta tas (`heapUsed`) | −113 968 octets | −160 octets |
| **Gain** | | **52,99 %** |

Non-régression : `detect.mjs` ne signale plus `ledger.ts` ; `npx vitest run` 24/24 (dont la détection d'une chaîne rompue), `node --test .claude/skills/greenskill/scripts/` vert.

### 2. Faux positif corrigé dans le détecteur — `svelte-effect-write-read` (4 signalements sur `src/routes/hasards/+page.svelte`)

L'effet qui charge la réplique du croupier **écrit** `patter` et `failure` sans jamais les lire ; le détecteur prenait chaque affectation pour une lecture de l'autre. Le détecteur ne retient désormais comme lecture qu'une mention qui n'est pas une affectation. Un cas propre « écriture seule, y compris dans un `.then` » a été ajouté au test : il échouait avant la correction, il passe après. Les fixtures de la règle déclenchent toujours.

### 3. Signalements examinés et laissés en l'état (justifiés)

| Fichier | Règle | Pourquoi on ne corrige pas |
|---|---|---|
| `src/lib/visit.svelte.ts:89` | `ts-await-in-loop` | Trois mises au plus, envoyées dans l'ordre exprès : la dernière réponse contient alors le registre avec toutes les mises du visiteur, et l'on ne sollicite pas trois fois la limite de débit à la même milliseconde. |
| `src/lib/server/mcp.ts:59` | `ts-find-in-loop` | `includes` sur 7 souvenirs pour 7 souvenirs : 49 comparaisons, taille fixée par la collection. Un `Set` ajouterait du code sans gain mesurable. |
| `src/lib/ledger.test.ts:49` | `ts-await-in-loop` | Le test construit une chaîne : chaque empreinte dépend de la précédente, l'ordre est obligatoire. |

## Coût du skill lui-même

`tokens ≈ octets lus et produits dans le contexte / 4` : `SKILL.md` (2 456 o) + sortie JSON de `detect.mjs` (≈ 1 600 o) + extraits inspectés (≈ 3 500 o) + modules de mesure (≈ 1 500 o) + diff émis (823 o) ≈ 9 900 o, soit **≈ 2 500 tokens** pour cette passe. La détection elle-même tourne dans un script, hors contexte.
