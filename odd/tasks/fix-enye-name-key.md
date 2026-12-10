# Fix — "ñ" is a distinct letter in name keys
Objective: the uniqueness key of ingredient and dish names keeps "ñ" distinct from "n" ("Año" ≠ "Ano"), and keys already stored are rewritten to the new rule.
Branch: `fix/enye-name-key` · Delivery: ask-on-risk · Runners: Vitest (unit), Playwright (e2e), cargo check (Rust).

## Specs
- S1 — Key rule (backlog item "ñ==n in name keys", user: "Me encaja, dame el prompt de la ñ"):
  - `nameKey` (`src/app/shared/domain/names.ts`) keeps lower-casing, whitespace normalization and accent removal, but "ñ"/"Ñ" stay as "ñ". Examples: `nameKey('Año') === 'año'`, `nameKey('AÑO') === 'año'`, `nameKey('Ano') === 'ano'`, `nameKey('Azúcar') === 'azucar'`, `nameKey('Pingüino') === 'pinguino'`.
  - Consequence: "Piña" and "Pina" can coexist in the same catalog (ingredients and dishes); "Piña" and "PIÑA" are still duplicates.
- S2 — Stored keys (persisted data): rows saved before the fix hold `name_key` values computed with the old rule. On each repository's `list()` (ingredients and dishes), rows whose stored `name_key` differs from `nameKey(name)` are rewritten. Idempotent; no new Rust migration; the old migrations are not edited. The new rule only splits keys (never merges them), so the rewrite cannot violate the UNIQUE constraint.
- S3 — Calendar search (assumption, parent): the dishes panel search stays lenient — typing "pina" still finds "Piña" — through a separate search key that folds "ñ" like today.
- S4 — Best-effort rewrite (review R3-001/R3-002, user: "Sí, dame el mini-prompt"): a failing per-row UPDATE in `list()` must not reject `list()`. The failure is reported with `console.warn`, the remaining stale rows are still attempted, and `list()` returns the rows it read. The stale key is retried on the next `list()` (idempotent rule from S2).

## Tasks
- T1 — S1-S3 · route: external agent · status: done (see L3) · commit 1f9d5d5
- T2 — S4 · route: external agent · status: done (see L6)

## Log
- L1 (2026-12-10, user): "Me encaja, dame el prompt de la ñ" — accepting the recommendation to fix "ñ == n" before real data accumulates.
- L2: Risk: item 1 (rewrites `name_key` of existing stored rows). The review assessment of the commit must be escalated with it.
- L3: Parent review — `nameKey` recomposes `n`+U+0303 into "ñ" before stripping marks (decomposed input covered); `searchKey` = `nameKey` with "ñ"→"n", used only by `panelDishes`; both repositories select `name_key` in `list()` and UPDATE only stale rows; migrations untouched (comment only). Checks: build OK, 312/312 unit, 36/36 e2e, cargo check OK. Dev DB has no names with "ñ", so the rewrite is a no-op there; the rewrite path is covered by unit tests with a fake database, not by an end-to-end run against real SQLite. Approved.
- L4: RDD — assessment escalated with item 1 (high, review_due); user granted consent; lenses review-risk (no findings: positional binds, split-only rewrite cannot hit UNIQUE, idempotent, partial run self-heals) and review-reliability approved with advisory findings: R3-001/R3-002 (WARNING) a failing per-row UPDATE now rejects `list()`, so a busy/locked DB breaks catalog loading although the SELECT succeeded — make the rewrite best-effort; R3-003 (SUGGESTION) no integration test against real SQLite. Acknowledged, lineage review-6908b31c03579a6f.
- L5 (2026-12-10, user): "Sí, dame el mini-prompt" — fix R3-001/R3-002 before opening the PR (S4, T2).
- L6: Parent review — per-row `try/catch` around the UPDATE in both repositories, `console.warn` with table and row id (no name), loop continues, `list()` returns the read rows; tests make the fake reject one row and assert both rows listed, both UPDATEs issued, one warning without the name. Checks: build OK, 314/314 unit, 36/36 e2e, cargo check OK. Approved.
- L7: RDD — assessment of 70ac35b (base 60decf2): medium, review_due false (under_budget); not auto-reviewed. Next: push and PR on user request.
