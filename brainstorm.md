# Idea Search Method — 16:39 → 17:05 (25 min)

Goal: **1st place nationally** + **2–3 synergistic partner défis max** (more only if time remains before 02:00).

**Core rule:** search like a tree, not a one-shot dump. First find the strongest **high-level approaches** (broad, lightweight, unanchored), pick only the best 2–3 territories, then go deep **one territory at a time**. Never anchor the model with examples, genres, or named references.

---

## Step 0 — Raw Context Pack (2 min)

Assemble `[CONTEXT]` with raw primary material only (no hints, no pre-filtering):
1. Full text of the official national subject.
2. Real facts, numbers, resources, and voice from the host association.
3. Full list of 2026 partner défis (expected deliverables / *"éléments attendus"* and prizes).

---

## Step 1 — Map the Crowd & Blind Spots (3 min)

Goal: see where ~900 teams (including AI-assisted ones) will converge, and surface unexplored territory. No ideas yet.

```text
Here is the full Nuit de l'Info 2026 brief:
[CONTEXT]

Do not propose any project ideas yet:
1. Analyze where the majority of ~900 teams (including AI-assisted ones) will naturally converge tonight (concepts, structures, tones).
2. Identify the blind spots: real tensions, mechanics, or ground truths inside the association's brief that almost nobody will think to build around.
```

Save the output as `[CROWD_MAP]`.

---

## Step 2 — Find the Best High-Level Approaches (5 min)

Goal: explore **strategic territories / angles** wide and fast—**do NOT flesh out apps, screens, or mechanics yet.** Run in 1–2 fresh sessions (optionally different models).

```text
Official context:
[CONTEXT]

Convergence zone to avoid:
[CROWD_MAP]

Goal: find the highest-ceiling strategic approaches to win 1st place nationally at Nuit de l'Info 2026.

Do NOT design full apps or features yet. Reason from first principles of the brief (no genre boxes, no familiar templates):
1. Propose 6 to 8 genuinely distinct high-level approaches / angles—different in nature, not variations of one idea—that stay outside the convergence zone and hit the real heart of the association's mission.
2. Keep each approach tight (3 lines max):
   - The core angle / thesis.
   - Why it hits hard for a national judge screening ~900 sites in under a minute.
   - Its biggest risk.
3. Rank the top 3 approaches with the highest ceiling for 1st place nationally and briefly explain why.
```

**Human gate (2 min):** You and your teammate pick the **2 or 3 best approaches** to explore deeply. Drop everything else.

---

## Step 3 — Deep Dive One Approach at a Time (6 min)

Open **one fresh session per chosen approach** (run in parallel between you and your teammate). Each session goes deep on **only `[APPROACH]`**—never all approaches at once.

```text
Official context:
[CONTEXT]

Convergence zone to avoid:
[CROWD_MAP]

Selected approach to explore deeply:
[APPROACH]

Turn this single approach into 2 to 3 concrete, buildable web concepts capable of winning 1st place nationally (final user-facing app in French).

Real winning criteria (the only constraints):
- Unmistakable and gripping within the first 10 seconds without a wall of text.
- Complete, memorable 60–90 second arc for a judge screening ~900 entries.
- Faithful to the association's real mission (they would genuinely want to showcase it).
- Buildable by 2 developers in one night (playable core by 21:30, polish 02:00–05:00).
- Cleanly accommodates 2–3 partner défis without breaking coherence.

For each concrete concept, provide:
- Core concept in one sentence.
- What the judge experiences (0s → 30s → ending).
- Why it cannot be confused with any other entry.
- Which 2–3 partner défis fit natively.
- Biggest execution risk.
```

---

## Step 4 — Adversarial Jury Critique & Mutation (4 min)

Pick the **top 3 concrete concepts** across all deep dives, then open a **fresh session**:

```text
Official context:
[CONTEXT]

Here are 3 candidate concepts aiming for 1st place nationally:
[CANDIDATE 1]
[CANDIDATE 2]
[CANDIDATE 3]

Act as a demanding, clear-eyed national jury member (reviewing ~900 entries, under a minute per site):
1. For each candidate, call out ruthlessly: its real strength, any risk of blending in with other entries, and what could break in a single night.
2. Rank them by real probability of winning 1st nationally.
3. If fusing two ideas or shifting the angle makes the winner clearly stronger, propose that mutated version.
```

---

## Step 5 — Human Call & Scope Knife (3 min)

1. **Human decision:** pick the concept with real punch and soul that you and your teammate want to build until 05:00.
2. **Cut scope** and draft `docs/spec.md`:

```text
We are locking this concept to win 1st nationally:
[CHOSEN CONCEPT]

Context & défis:
[CONTEXT]

Turn this into a ruthless, shippable execution plan for 2 developers (playable core by 21:30, no new features after 02:00, code freeze at 05:00):
1. The essential pieces that drive 90% of the impact.
2. Explicit anti-scope (everything we refuse to build).
3. The 2–3 chosen partner défis (plus one optional reserve if ahead before 02:00).
4. Ready-to-paste content for docs/spec.md (sections 1 to 5).
```

By **17:20 latest**: `docs/spec.md` is locked—stop ideating, start building.
