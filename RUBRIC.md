# P/E/R Distributor Rubric

**Purpose:** Score stalled work for routing. A structured, evidence-based triage for artifacts that have been sitting on your desktop, in your drafts folder, or at the bottom of your priorities list.

Born from one observation: most "dead drafts" are not failures of effort — they are failures of triage. A 30-second scoring pass is usually enough to decide *ship, defer, or kill*.

## The three scores

### P — Probability of meaningful success if shipped (0–100)

Meaningful success = the artifact produces a downstream action (reply, booking, approval, revenue, citation, meeting).

| Range | Meaning |
|-------|---------|
| 80–100 | Named counterparty, warm relationship, prior positive signal, fits their stated need |
| 60–79  | Named counterparty, no prior relationship but matched fit |
| 40–59  | Target demographic but no named person; or named person but weak fit |
| 20–39  | Speculative — no counterparty, or counterparty uncertain |
| 0–19   | Near-zero — counterparty dead, stale intent, wrong audience |

### E — Effort to finish + distribute, in hours (0–40)

Hours of your time required from "now" to "sent."

| Range | Meaning |
|-------|---------|
| 0–2   | Copy, paste, click send. Template exists. |
| 2–8   | Light edit + send. One review cycle. |
| 8–20  | Substantive rewrite or multi-piece deliverable. |
| 20–40 | Full new draft or complex multi-stakeholder coordination. |

### R — Reputational / legal risk if shipped with typical errors (0–100)

"Typical errors" = a 1% rate of typos, a minor factual error, mild tone miscalibration — *not* malpractice.

| Range | Meaning |
|-------|---------|
| 80–100 | Legal opinion, court filing, regulatory response, signed contract |
| 60–79  | Client-facing professional advice, first impression with high-value prospect, PR-sensitive external comms |
| 40–59  | Professional peer outreach, published commentary under byline, investor/grant submissions |
| 20–39  | Coffee invites, scheduling, status updates to existing contacts, follow-ups |
| 0–19   | Internal notes, drafts-for-review, low-stakes confirmations |

## Decision matrix

**R is a gate, not a multiplier.** High risk always routes to a human, regardless of P and E.

| P      | E    | R     | Route                                  |
|--------|------|-------|----------------------------------------|
| any    | any  | ≥70   | **HUMAN REVIEW** (R-gate override)     |
| ≥50    | ≤2   | ≤30   | **AUTO-SHIP** with short recall window |
| 20–49  | ≤2   | ≤30   | **AUTO-SHIP** (cheap test)             |
| ≥50    | 3–8  | ≤30   | **ACCELERATE** — schedule + draft final |
| ≥50    | ≤20  | 31–69 | **DECIDE** via review gate             |
| <20    | any  | any   | **ARCHIVE** with one-line why          |
| otherwise |   |       | **DECIDE** via review gate             |

## Calibration notes

- Rubric is v0.1; expect to push back on category definitions after your first scoring pass.
- When in doubt, route HUMAN REVIEW (fail-safe toward human).
- Rescore on material change (new email, file edit, counterparty update).
- **Archive is a valid terminal state, not a failure.** Killing a stalled artifact is progress.

## Evidence fields

Record alongside each score:

- `reason_P` — the specific signal that produced this P
- `reason_E` — effort breakdown (hours × phases)
- `reason_R` — what kind of error would matter for this item
- `counterparty` — named person/org or `UNKNOWN`
- `suggested_route` — from the matrix above

## How the CLI fits in

The `distributor scan` command surfaces candidates from three sources:

1. **Directories** — any `--scan-dir=PATH` you point it at (e.g. `~/Desktop`, `~/Drafts`), filtered to document extensions older than `--stale-hours=N`.
2. **Observations** — a directory of markdown files with frontmatter; only those tagged `graveyard` or `graveyard-risk` surface.
3. **Priorities JSON** — a `{focus: [{project, priority, items: [...]}]}` file listing explicit backlog items.

The CLI does not score — it only enumerates. Scoring is a human (or LLM) pass over the emitted JSON, applying the rubric above.
