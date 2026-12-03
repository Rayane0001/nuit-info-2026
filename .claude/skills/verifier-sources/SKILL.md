---
name: verifier-sources
description: Verify that every real fact shipped in the museum (exhibits, « déjà en cours » lines, bluff-game cards) is backed by a source that was actually opened and says what we claim. Use before merging content, when adding or editing a data file with facts, or when the user types /verifier-sources.
---

# Source verification

The project rule is absolute: never invent a fact, a number or a quote. A fact is verified only when its source page has been opened in this session and supports the exact claim.

## Steps

1. List every factual entry in the data files (`src/data/**`, any `cartes*.json`, `collection*.json`) and in French copy that states a date, place, number, name or quote.
2. For each entry, open its `source` URL. Prefer the primary source (institution, journal, press release) over news sites and over Wikipedia.
3. Compare, field by field: date, place, people, numbers, and the wording of the claim. Check the scope too (for example "road vehicles only", "wild poliovirus").
4. Record the result on the entry: `verifie: "AAAA-MM-JJ"` and, if the claim had to be narrowed, the corrected wording. An entry whose source is dead, paywalled or does not support the claim gets `verifie: false` and must not ship.
5. For bluff-game cards: only the **true** story needs a source. Check that every bluff changes an object, place, date or mechanism, and never says anything false about a named person.
6. Report in French: one table (entry, claim, source, status, correction). Unverified entries first.

## Rules

- Memory is not a source. A date remembered is still unverified.
- One source per fact is the minimum; a surprising claim needs two.
- Real exhibits and happy accidents must date from 2006 to 2026.
- Credit any image or dataset in `CREDITS.md` the moment it is added.
