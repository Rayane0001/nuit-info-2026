# Spec — Nuit de l'Info 2026

> **Concept chosen 17:35** (owner delegated the call: « I don't care just brainstorm the best idea ever »). Still open: hosting account, défi registration, sources.
> Priority: **1st place nationally** + **5 partner défis** chosen for prize size (owner decision 17:10; supersedes the 2–3 cap in `AGENTS.md`).
> **Rev. 17:55** (checked against the official PDF and nuitdelinfo.com): no cote shown while choosing, two-speed clock, flat corridor as the baseline, one sourced « déjà en cours » line per memory, mirror rule, build order and cut line (§6), verified Nuit data (Appendix A).
> **Rev. 18:00 (final, after review):** the clock can no longer starve the stake; mise counts always shown, cote only once established; ledger on D1 instead of a Durable Object (no second Worker); live AI dots by polling, not WebSocket; abuse limits on tickets and mises; Data Detective narrowed to one result; contradictions on exhibit count, reduced motion and screen readers resolved. Housekeeping: `docs/*.pdf` is git-ignored (third-party logos, public repo).

## 1. National Subject
- **Host:** no external association this year. The 20th edition is carried by the Nuit de l'Info itself, so "association fidelity" means the Nuit's own 20 years plus real, sourced human achievements.
- **Core theme / mission:** build *votre musée des réussites de l'Humanité*, 2006 → 2046. The narrator typed anything into an obscure AI's prompt, saw 2046, and came back to 2026 to guide today's « Nuitudiants » towards the future they glimpsed.
- **Explicit subject requirements:**
  - A museum: guided visits, themed rooms, unusual collections, permanent or temporary exhibitions.
  - Covers 2006–2046: inventions, discoveries, innovations, human adventures (mad scientists, Concours Lépine inventors, collectives, happy accidents).
  - *« Vos souvenirs du futur commencent déjà à s'effacer. Le temps presse. »*
  - Open to all, **accessible au plus grand nombre**; transmit, inspire, make people want to build that future.
  - Humanity succeeded *« malgré des évènements parfois terribles »*: no naive techno-optimism.
  - *« Faites-nous rêver »*, *« n'oubliez pas de vous amuser »*.
- **Three subjects this year, teams build one:** 1 — Musée (new, 2026); 2 — Explorateur (2018, Stéphane Lévin); 3 — Surfeurs (2020, Surfrider Foundation). **We build subject 1.** Official PDFs: https://www.nuitdelinfo.com/materiel_communication/2026/sujets/ (keep local copies out of git: third-party logos and photos).
- **Real facts to integrate (never invent):**
  - The Nuit's 19 past subjects, verbatim from nuitdelinfo.com (2007 « Le défi d'une nuit, un projet de folie… » → 2025 « Le Village Numérique Résistant »), e.g. 2016 « Venir en aide aux réfugiés », 2023 « Faire face au changement climatique : le vrai du faux », 2024 « Et si l'océan était un corps humain ? ».
  - First edition, 2007: 202 participants, 23 teams, 9 sites, 7 défis. 2025 edition: 6635 participants, 989 teams, 78 sites, 42 défis. All 19 years in Appendix A (nuitdelinfo.com, read 3 Dec 17:50).
  - **The 6 real exhibits** (2006–2026, each with *pari pris → pari tenu*; dates from memory at 17:55, URLs still to open, a missing `source` keeps the data test red):
    1. Leaded petrol for road vehicles, last litre sold: Algeria, July 2021; bet placed 2002 (source checked, see §2).
    2. Gravitational waves: predicted 1916, detected 14 Sep 2015, announced 11 Feb 2016. The longest bet on the wall: 99 years.
    3. Philae on comet 67P: Rosetta launched 2 Mar 2004, landing 12 Nov 2014.
    4. First image of a black hole (M87*): 10 Apr 2019.
    5. Africa certified free of **wild** poliovirus: initiative launched 1988, certified 25 Aug 2020. Vaccine-derived cases continue, so the cartel must say « sauvage ».
    6. First malaria vaccine recommended by WHO (RTS,S): work begun 1987, recommended 6 Oct 2021.
    - Reserve: Higgs boson (predicted 1964, announced 4 Jul 2012); one real Concours Lépine laureate (none found yet).
  - The Paris Agreement (adopted 12 Dec 2015) is not a bet won, so it is not an exhibit. It is text on the 2026 line, sourced like an exhibit: « Pari pris : 2015. Pas encore tenu. »

## 2. Winning Concept & Art Direction
- **Title:** *Inventaire avant oubli* — Musée des réussites de l'Humanité, 2006 — 2046. On the wall, the thesis: « Chaque réussite fut un pari. »
- **One-sentence core concept:** one corridor in ink on paper, twenty years behind you and twenty ahead; the far end (2046) is un-drawing towards you, and you have three jetons to stake on the futures you commit to carry back.
- **The symmetry (aimed at the jury, which is the Nuit itself):** the floor carries one plaque per Nuit. Behind the line, 20 engraved plaques, 2007 → 2026, with the real subjects. Ahead, 20 blank plaques, 2027 → 2046. What the visitor saves is engraved on the blank ones: the memories you bring back become the subjects of the Nuits to come. The 40th Nuit is in 2046.
- **What the plaques say:** each engraved plaque carries the year, the real subject and that edition's participants (202 in 2007 → 6635 in 2025): the Nuit's own bet, won underfoot. The 20th plaque (2026) is being engraved tonight: « Musée des réussites de l'Humanité ». A saved memory is engraved on the plaque of its own year (2041 → Nuit 2041; the seven years are distinct), so the last line is computed, never hard-coded: three picks « Il reste 17 Nuits à écrire », *tapis* 19, nothing saved 20.
- **Curatorial principle:** every réussite is a *première fois* (left wall) or a *dernière fois* (right wall: what humanity ended, shown as its last specimen). The brief's four forms are named on the walls: *exposition permanente* (2006–2026, real and sourced), *exposition éphémère* (2026–2046, erasing), *collection insolite* (the « Salle des hasards heureux »), *visite guidée* (the idle mode).
- **Through-line: pari pris, pari tenu.** Every real cartel carries two dates: when the bet was placed and when it was won. The visitor's three jetons are the same object one step later: « Pari pris : 3 décembre 2026. À tenir avant 2046. » The ticket is that betting slip.
- **Mirror rule:** a real exhibit hangs opposite the memory it makes believable: plomb 2021 ↔ plastique 2041; image du trou noir 2019 ↔ nuit étoilée 2040; vaccin antipaludique 2021 ↔ antibiotique 2033; Accord de Paris (the line) ↔ glacier 2044. The past wall is the evidence that bets get won, not a preamble before the game.
- **First exhibit, at the entrance (source checked):** « Dernier litre d'essence au plomb pour voitures. Algérie, juillet 2021. Pari pris en 2002, quand 117 pays en vendaient encore. » UNEP press release, 30 Aug 2021: https://www.unep.org/en/news-and-stories/press-release/era-leaded-petrol-over-eliminating-major-threat-human-and-planetary — road vehicles only, say so on the cartel.
- **The seven memories of 2046 (draft copy; fiction, labelled « souvenir » on every cartel; each answers a hardship and echoes a past Nuit):**
  1. *Dernière* — « Dernier déchet plastique repêché en Méditerranée », 2041. Après l'été des plages fermées. (Nuits 2020, 2024)
  2. *Première* — « Premier glacier alpin à regagner du terrain », 2044. Après les hivers sans neige. (Nuit 2023)
  3. *Dernière* — « Dernier mot de passe », 2037. Après la grande fuite. (Nuit 2025)
  4. *Dernière* — « Dernière nuit passée dehors faute de toit », 2039. Après l'hiver de 2032. (Nuits 2016, 2019)
  5. *Dernière* — « Dernier téléphone jeté », 2035. Après la pénurie de métaux. (Nuit 2009)
  6. *Première* — « Première nuit étoilée au-dessus de Paris », 2040. Après les grandes coupures.
  7. *Première* — « Premier antibiotique trouvé par hasard dans le compost d'une cantine », 2033, médaille d'or du concours Lépine. Après les infections résistantes.
- **« Déjà en cours en 2026 »:** every memory carries one real, sourced line showing the bet is already placed. It is our answer to "no naive techno-optimism", to "never invent", and to *donner envie de construire*: the visitor leaves knowing where to start. Shown in the memory's dossier and printed on the ticket for the saved ones. Candidates (from memory, each needs its URL):
  1. EU single-use plastics directive 2019/904, bans in force since 3 Jul 2021.
  2. United Nations: 2025, International Year of Glaciers' Preservation.
  3. Passkeys: joint commitment by Apple, Google and Microsoft to the FIDO standard, May 2022.
  4. Finland's « Logement d'abord » national policy, since 2008.
  5. French *indice de réparabilité* (1 Jan 2021); EU repair directive 2024/1799.
  6. French *arrêté* of 27 Dec 2018 on light pollution.
  7. Teixobactin, an antibiotic found in soil bacteria nobody could grow before (Nature, Jan 2015).
- **Why it stands out:** the strongest teams will ship a free-roam 3D gallery or a grid of invention cards with a chatbot guide. We build on the sentence almost nobody will use (the memories are fading), on a shape read in two seconds, and on the Nuit's own twenty years.
- **Art direction (anti-AI-slop):** printed museum, not science fiction. Archival paper `#F5F0E6`, India ink `#141413`, one vermilion accent `#C9332B`, brass rules `#A6894A` (decorative only unless contrast is checked). Real cartels: inventory numbers, dates, provenance. Self-hosted OFL serif + mono. Hand-made SVG line drawings; CC/public-domain photos for real exhibits only. **No AI-generated images, no gradients, no neon, no glassmorphism.** Motion is the ink leaving. Sound is off by default, behind a visible toggle.

### 2.1 Jury arc (target < 90 seconds)
- **0–10 s (hook):** the corridor appears whole, the 2046 end fully drawn: that is the glimpse. After two seconds the far end starts to un-draw. One cartel, the title, « Souvenirs restants : 7 », and one call to action printed as the brief's own words: « Saisissez n'importe quoi », with a small line under it: « une touche, un geste : n'importe quoi ». Any key, tap or scroll starts. The landing must read as a museum, never as a chat box: no text field.
- **10–40 s:** the permanent exhibition, 6 real exhibits, the engraved plaques underfoot, then the line: « Vous êtes ici — jeudi 3 décembre 2026, 16 h 39 » with the Paris Agreement text.
- **40–70 s (signature interaction):** seven memories of 2046, each born from a hardship, each fading. Three jetons, one per memory or all three on one (*tapis*, which opens that memory's full dossier). **No cote is shown while choosing:** it would put odds on someone's last night outside, bias the choice and add reading to a 30-second window.
- **« Rien ne va plus »** fires by itself when the third jeton is placed, or when the visitor presses it (always visible, also with 0, 1 or 2 jetons placed). Unstaked memories erase and stay as empty frames with their inventory number.
- **70–90 s (payoff):** the 20 future plaques, yours engraved, the others blank: « Il reste 17 Nuits à écrire. » A ticket, « Inauguration : jeudi 6 décembre 2046 — 40ᵉ Nuit de l'Info » (first Thursday of December 2046, computed), with a calendar file. Then what visitors really staked, human or AI:
  - **Always shown:** the real mise count per memory and its share (« 12 mises sur 41 »). Never empty, never invented.
  - **Cote, only when established:** pari mutuel, all mises ÷ mises on this memory, shown once the ledger holds ≥ 20 mises in total; below that the line reads « cote non établie ».
  - « Revenir au 3 décembre 2026 » restarts the visit (défi juries will come back).
- **The clock, at two speeds, and it cannot starve the stake:**
  - Before the line the erasure is ambient: it eats the far end of the drawing and never reaches a memory, so a slow reader loses nothing.
  - Crossing the line starts the real count: one memory goes every 6 seconds, highest inventory number first.
  - It never takes a memory holding a jeton, and it stops when the memories left equal the staked memories plus the unplaced jetons. So 7 → 3 takes 24 s at most and the visitor can always place all three jetons.
  - When the clock has nothing left to take and the visitor stays idle 8 s, « Rien ne va plus » fires.
- **The *visite guidée* is the idle mode:** 8 seconds without input and the museum walks the visitor down the corridor; any input hands control back. Under `prefers-reduced-motion` it moves section by section (focus and scroll jump, no animation) instead of being disabled. A judge who does nothing reaches an ending in about 90 seconds: nothing staked is a real ending, 20 blank plaques, « Il reste 20 Nuits à écrire. », and the way back to the line.

### 2.2 Doors, accessibility, risks, anti-scope
- **One corridor, three side doors:** the national path never depends on a défi room. « Salle des hasards heureux » (CGI), « Récolement » (BGH) and « Boutique du musée » (Decathlon) open off the corridor; each défi jury gets its door from the README.
- **Accessibility (subject requirement):** real HTML text throughout; « Figer le temps » stops the clock (WCAG 2.2.1); `prefers-reduced-motion` switches to stepwise states; full keyboard path with visible focus; a fading memory stays fully readable to screen readers until the clock or « rien ne va plus » erases it, and each loss is announced in a polite live region (« Souvenirs restants : 5 »); an erased memory keeps an accessible empty frame (« Souvenir effacé, n° … »); contrast AA.
- **Open risks:** baseline first. The flat corridor (a plain vertical document: premières on the left wall, dernières on the right, the plaques as the spine) is the jury path and ships first. The perspective lives in one static SVG at the entrance, the glimpse, un-drawn with `stroke-dashoffset`: it works on any phone and costs no scroll performance. A scrolling CSS-perspective corridor is a stretch after 21:30, never a dependency. Every real exhibit, the line's Paris text, every « déjà en cours » line and every happy accident must carry a checked source; only the leaded-petrol one is checked so far.
- **Explicit anti-scope:**
  - No 3D engine, no free-roam navigation, no room map, no second corridor.
  - No chatbot guide, no quiz, no accounts, no i18n, no CMS, no wheel of fortune.
  - Corridor: exactly 6 real exhibits and 7 future memories. Side rooms (bluff cards, the MCP injection cartel) hold their own sourced items and never enter the corridor.
  - No free text stored on the server (no moderation, no personal data); IP addresses are never stored.
  - No AI-written facts, odds or customer reviews.

## 3. Chosen Partner Défis (5 = the registration cap; owner call 17:10: the five biggest prize pools)

€2,300 if all five take first place. Each idea below is built against that jury's published criteria, and the five share one system: the visitor's three red dots are *mises* on the future, kept in one ledger (§4).

| # | Défi (Partner), prize | Winning idea | Expected Deliverables (*éléments attendus*) | Where Jury Sees It | Branch |
|---|---|---|---|---|---|
| 1 | GreenSkill (Salvia), €600, 1 winner | A skill that proves its gains: detect → fix → measure. Bundled detector scripts, an anti-pattern catalogue for the languages we actually ship (TypeScript/Svelte, SQL) plus the brief's own C# examples, a regression budget for maintenance, and a published before/after report on our own code | A Claude skill that detects and fixes resource-wasting code structures in our national code; triggers on "réduis la consommation de …" or `/greenskill-analyser` | `.claude/skills/greenskill/` + `docs/greenskill-rapport.md` + README section | `defi/greenskill` |
| 2 | IA qu'à demander (Cyberg), €600, 1 winner | The AI is a visitor, and its visit shows on the site: it takes a ticket, reads cartels, places a mise, and the red dot appears in the corridor marked « IA » (polled every 5 s). Future memories fade for it too (the ticket carries its start time; the server applies the same clock). A `visite_guidee` prompt turns any assistant into the museum guide | MCP server wired to the real site; ≥ 3 tools that use the site, one that acts; clear tool names/descriptions; README to plug a client. Bonus: online HTTP transport, authentication, input validation, confirmation before action, prompt-injection protection, a clever or funny use | `/mcp` endpoint + « IA » dots in the corridor + README | `defi/mcp` |
| 3 | All in sur l'expérience utilisateur (CGI), €500 / €200 / €100 | The stake is the museum's core: three jetons, *tapis*, « rien ne va plus », then the mises and cotes once the stake is closed. The AI component is the bluff game of the « Salle des hasards heureux » (see edge 3), playable alone in 30 seconds. Cheap bonus points: themed 404, « Main du hasard » random visit, opt-in synthesized sounds, a 20th-edition easter egg | Integrated in the main project; real value for the user; ≥ 1 casino-inspired mechanic; an AI component used intelligently; no real money. Bonus: +1 per extra casino reference (easter eggs, themed 404, random mode, avatars, sounds), +1 for an online demo | The future wing itself + « Salle des hasards heureux » | `defi/casino` |
| 4 | Data Detective (BGH), €300, 1 winner | « Récolement »: the museum's own audit of **one result**, the leading memory's share of mises (always real, unlike a cote that may be « non établie »). Shows the ledger rows and the formula with its numbers; replays a double-counted mise (a client retry that slipped past idempotency) on a copy of the ledger with before/after; then accept the correction or leave it « à vérifier » with a motif, written to a tamper-evident journal | From the chosen result the user can: see the source data or the calculation rule; replay an inconsistency and compare initial vs corrected result; accept the correction or leave it to verify, with choice and motif kept consultable. One result, one control | Last room, on the result: « D'où vient ce chiffre ? » | `defi/detective` |
| 5 | Description Produit Caméléon (Decathlon Digital), €300 / €200 / €100 | « La boutique du musée — s'équiper pour 2046 », the natural place for a product page and outside the national corridor. The page shape is computed from the product data, not hand-made twice; a « Pourquoi cette mise en page ? » panel shows which data triggered which module; a third product added in the JSON alone proves it generalises | A product-description sub-page that changes interface, wording and features per item, from the provided JSON. Levels: 1 variable layout; 2 creative UX (size guide, accessories, second life / repairability, field use); 3 accessibility + adaptive modes (plain reading, audio, typography); 4 AI adapting content to the user's level, beyond a chatbot | `/boutique/chaussettes`, `/boutique/velo-gravel` | `defi/cameleon` |

- **Shared rules:** the AI only selects and rewords curated content, never invents facts; every AI feature has a deterministic fallback and says on screen when it is used. No fabricated customer reviews (the Decathlon JSON only has a rating and a count). One tested module `src/lib/ledger.ts` computes every count, share and cote (corridor ending, Récolement, MCP); no cote is shown before « rien ne va plus ». Casino vocabulary stays inside the printed-museum look: *cote*, *mise*, *jeton*, no green felt.
- **Edge per défi (what the other teams will not have):**
  1. GreenSkill: no measured gain, no fix. A correction is kept only if the bundled measure script shows a gain and the tests stay green. Detection runs in scripts, so the skill itself spends few tokens and reports its own cost. A `fixtures/` folder of wasteful samples lets the jury run `/greenskill-analyser` in a minute, and a test checks every catalogue rule fires on its fixture.
  2. MCP: a side-room cartel « Injection de prompt, vers 2025 » (sourced: OWASP Top 10 for LLM Applications, LLM01) that tries to hijack the visiting AI. The limits live on the server (§4 abuse limits, valid ids, explicit confirmation), so an assistant that obeys the cartel still cannot do damage. Committed attack tests: injection, replay, ticket flood, mise flood, invalid id. Cyberg sells pentests; claim defence in depth, not immunity.
  3. Casino: in the « Salle des hasards heureux », a bluff game against the obscure AI. It deals a real discovery and claims « née d'un accident »; the visitor stakes jetons on « je te crois » or « tu bluffes »; the flipped card gives the truth and its source. The AI adapts its bluff rate to how the visitor calls, then shows its odds. Prize: a fourth red dot. It resolves in 30 seconds with zero other visitors.
  4. Data Detective: a correction is a contra-entry (*extourne*), never a deletion: the one room where nothing fades. The replay runs on a copy, so the jury can replay as often as it likes without corrupting the ledger. The result always says how many mises are « à vérifier ». Motif from a fixed list, so no free text reaches the server. The journal is hash-chained (each row stores the hash of the previous one) and the room shows « journal intègre » or the first broken row.
  5. Caméléon: prove it generalises. A third Decathlon product added in the JSON alone, no code change, and a test that renders every product.
- **MCP tools:** `prendre_un_billet`, `parcourir_collection`, `lire_cartel`, `miser` (acts; needs a ticket, a valid memory id, `confirmation: true`, and goes through the same ledger rules as the site). Prompt `visite_guidee`. Check the 2026-07-28 MCP spec linked by the défi before coding.
- **Happy accidents for the bluff game, all 2006–2026 (from memory, each needs its URL):** YInMn blue, a new pigment found while looking for something else (Oregon State, 2009); the wax worm that eats polyethylene, noticed by a biologist cleaning her beehives (2017); the PET-digesting enzyme improved by mistake (Portsmouth / NREL, 2018); the gel-coated nanowire battery (UC Irvine, 2016); the « perytons » of the Parkes radio telescope, a mystery traced to the staff microwave oven (2015). Bluffs, real but no accident: gravitational waves, Philae, the malaria vaccine.
- **Swap-ins, in order:** Bug dans la matrice (CESI Saint-Nazaire, €200), Débranchez le serveur (AXOPEN, €150 / €100 / €50 / €50), Conforme by design (IUT Bayonne, €150 / €100 / €50).
- **Official défi registration deadline:** target before 21:30, 5 max (warm-up sheet). Owner registers all 5.

## 4. Architecture & Stack (final, docs read 3 Dec 17:57)
- **Language:** TypeScript everywhere (site, endpoints, MCP, tests). No Rust/WASM: nothing here is compute-bound.
- **Frontend:** SvelteKit 3.x (Svelte 5) + plain CSS, `@sveltejs/adapter-cloudflare`. Content pages prerendered to static HTML; server endpoints in the same repo; one route folder per défi so parallel branches do not collide. No Three.js (190 kB gzipped for the library alone, and a canvas hides the text from screen readers).
- **Host:** Cloudflare Workers, free plan (100,000 requests/day, 10 ms CPU per request, prerendered pages served as static assets). One Worker, one deploy, from `main` only. GitHub Pages is out because of défi 2.
- **Ledger: Cloudflare D1** (SQLite; free plan 5 M rows read and 100,000 rows written per day). Chosen over a Durable Object because a DO class has to be exported from the Worker, which the SvelteKit adapter's generated worker does not do without a second Worker; D1 is a plain binding read from `cloudflare:workers` `env` in any `+server.ts`, and its single primary gives the consistent writes the cotes and the journal need. Tables:
  - `tickets(id, source 'humain'|'ia', started_at)`
  - `mises(ticket_id, jeton 1–3, memory_id, created_at, PRIMARY KEY(ticket_id, jeton))`: the database itself refuses a fourth mise or a duplicate jeton, so a retry fails loudly instead of double-counting.
  - `journal(id, mise_ref, decision, motif, prev_hash, hash)` for the Récolement.
- **API (contract fixed before 19:00, every branch builds against it):** `POST /api/billets` → ticket; `POST /api/mises` (ticket, jeton, memory id; idempotent per ticket + jeton); `GET /api/mises` → counts per memory, total, `source` split, cote or `null`. The corridor polls `GET /api/mises` every 5 s at the ending to show « IA » dots. If the ledger is unreachable the journey still completes, computed in the browser, and the last room says so explicitly.
- **Abuse limits (trust boundary):** Workers Rate Limiting binding keyed on the client IP, never stored: tickets 30 per 60 s, mises 90 per 60 s, per Cloudflare location (a jury room shares one IP: tighter limits would lock judges out) (verify the binding on the free plan at scaffolding; if unavailable, say so in the README rather than pretend). All ids validated against `collection.json`; three mises per ticket enforced by the schema. The ledger is wiped of team test data before submission.
- **MCP:** `@modelcontextprotocol/server` v2, `createMcpHandler` (web-standard, stateless: a fresh server per request, state lives in D1), mounted in `src/routes/mcp/+server.ts` by forwarding the `Request`. Streamable HTTP online at `/mcp`.
- **AI:** défis 3 and 5 call Cloudflare Workers AI from a server function (binding, no API key; free allocation 10,000 neurons/day), answers cached per exhibit and level; deterministic fallback when the quota or model fails, labelled on screen.
- **Data:** one file `src/data/collection.json` (exhibits, memories, plaques, bluff cards, injection cartel) feeds the site, the MCP server and the tests; every real item must carry a `source` URL (test fails otherwise).
- **Tests (offline, < 60 s):** `npm test` = Vitest (data sources, `ledger.ts` counts/shares/cotes, clock rule, plaque count, journal chain) + Playwright jury path against a local preview with a local D1 (`wrangler dev`), mobile viewport, zero console errors.
- **Performance budget (4G, judged in under a minute):** landing ≤ 150 kB transferred, two subset WOFF2 files that never block the first paint, no network call needed before the first interaction.

## 5. Role Split & Branch Ownership (proposal — owner confirms)
- **Lead / National core & art direction:** Rayane — `feat/corridor`.
- **Backend (ledger + API first), MCP, AI, deploys & QA:** Oussama — `feat/ledger`, `defi/mcp`, `defi/casino`.
- **Future-wing mechanics, content sourcing, other défis:** Mirac — `feat/aile-2046`, `defi/detective`, `defi/cameleon`, `defi/greenskill`.
- **Load check:** Mirac carries four branches. With a fourth teammate: they take `defi/cameleon` and `defi/greenskill`, both outside the corridor. Without one: Caméléon stops at level 2, and GreenSkill is written in a quiet hour then run on the final code after 02:00 (it is a skill and a report, not an app feature).

## 6. Build Order & Cut Line
- **Now (17:20 milestone missed):** scaffold, deploy the shell to the Workers URL, fill `HANDOFF.md`.
- **19:00:** the live URL plays the whole national arc with no backend: entrance SVG, 6 real exhibits (any unsourced one keeps the data test red), the line, 7 memories, jetons, clock, ending computed in the browser. API contract (§4) merged as types + stubs.
- **21:30:** D1 ledger and API live, ticket and sources done; 5 défis registered; jury-path test green on a mobile viewport.
- **21:30 → 02:00:** the three doors and `/mcp`, one owner each.
- **Cut order, first out:** « IA » dot polling (keep the counts) → calendar file → sounds and easter eggs → *tapis* dossier → adaptive bluff rate (keep a fixed one) → Caméléon level 4 → scrolling perspective.
- **Never cut:** « Figer le temps », the keyboard path, the sources, the abuse limits, completing the visit when the backend is down.

## Appendix A — The Nuit's 19 past editions (nuitdelinfo.com, read 3 Dec 2026, 17:50)

| Year | Subject, as published | Participants | Teams |
|---|---|---|---|
| 2007 | Le défi d'une nuit, un projet de folie, votre seul ennui : le lever du soleil | 202 | 23 |
| 2008 | Nuit "sociable", communicante et innovante ! | 231 | 33 |
| 2009 | Développement durable, recyclage, réseaux sociaux & GreenIT : réseau social de récupération et valorisation des déchets informatiques | 584 | 79 |
| 2010 | Développement durable : l'organisation du co-voiturage au sein d'une communauté universitaire | 1012 | 115 |
| 2011 | Réseau social, quand tu t'offres à nous ! | 1361 | 144 |
| 2012 | Promotion et valorisation du patrimoine culturel français | 2113 | 203 |
| 2013 | Y-Commerce, Le commerce pour vous et par vous (Your Commerce) | 2853 | 294 |
| 2014 | La Nuit au service de l'Humanité | 2913 | 337 |
| 2015 | Urgences et Réseaux Sociaux | 2847 | 366 |
| 2016 | Venir en aide aux réfugiés | 3064 | 392 |
| 2017 | En route pour la fête ! | 3325 | 462 |
| 2018 | L'assistance numérique d'un explorateur en conditions extrêmes | 4027 | 554 |
| 2019 | Augmenter le pouvoir d'agir des étudiant·e·s en situation de précarité | 4185 | 528 |
| 2020 | Suivre l'activité des surfeurs et l'exposition à leur milieu | 1352 | 232 |
| 2021 | L'informatique à l'aide de l'histoire des sauvetages en mer | 3546 | 527 |
| 2022 | SexInfo, La prévention par le jeu | 4615 | 695 |
| 2023 | Faire face au changement climatique : le vrai du faux | 5578 | 806 |
| 2024 | Et si l'océan était un corps humain ? | 6027 | 904 |
| 2025 | Le Village Numérique Résistant : Comment les établissements scolaires peuvent tenir tête aux Big Tech ? | 6635 | 989 |

The 2018 title has a stray opening quotation mark on the site; it is dropped here.
