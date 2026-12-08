# F0 — Project skeleton
Objective: Tauri 2 + Angular 22 skeleton with a persistence port (SQLite in Tauri, localStorage in the browser).
Branch: `feat/f0-skeleton` · Delivery: ask-on-risk · Runners: Vitest (unit), Playwright (e2e), cargo check (Rust).

## Specs
- S1: Angular 22 app (standalone, signals, zoneless, SCSS, routing, no SSR) at the repo root, npm as package manager.
- S2: Tauri 2 in `src-tauri/`, productName "Calendario de Comidas", identifier `dev.calendariocomidas.app`, window title "Calendario de Comidas".
- S3: Persistence port (`init()`, `engine: 'sqlite' | 'browser'`) with a SQLite adapter (`tauri-plugin-sql`) and a browser adapter (localStorage), chosen at startup with `isTauri()`; no Tauri/browser API leaks through the port.
- S4: SQLite plugin registered in Rust with an (empty) migration list for `sqlite:calendario.db`; capabilities `sql:default`, `sql:allow-execute`.
- S5: Home shows "Calendario de Comidas", `data-testid="storage-engine"` with the active engine, and `data-testid="storage-error"` if init failed; the app never renders blank on init failure.
- S6: Unit tests (Vitest) for adapter selection and home states; Playwright smoke e2e in the browser asserting engine `browser`.
- S7: Scripts `start`, `build`, `test` (single run), `e2e`, `tauri`; `.gitignore` and README with prerequisites and commands.
- Out of scope: domain features, UI library, CI, icons, signing, WebdriverIO.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1, S7 | inline | done (build OK) | |
| T2 | S2, S4 | inline | done (cargo check OK, tauri dev OK) | |
| T3 | S3, S5, S6 | inline | done (8 unit + 1 e2e green) | |

## Log
- L1 (2026-12-08, user): "¿El final? No. Quiero que también guíes tú la implementación. Entonces, podemos ir empezando con lo que propones: el esqueleto de Tauri dos más ángulas, más el puerto de persistencia, con sus dos implementaciones."
- L2 (2026-12-08, user): "No, olvidate del otro agente. Haces tú todo"
- L3: Risk: item 5 (new dependencies and build/installer configuration). Independent verifier planned at the end.
- L4: T1/T3 evidence — `npm run build` OK; `npm test` 8/8 passed; mutation (inverted adapter selection) made 2 tests fail, restored; `npm run e2e` 1/1 passed (installed Playwright chromium-headless-shell v1255).
- L5: T2 blocker — `cargo check` fails: local rustc 1.88; wry 0.58 requires 1.92, tauri-plugin-sql 2.7 requires 1.94 (JS plugin is 2.7, Rust/JS minor must match). Needs `rustup update stable` (user decision, global toolchain).
- L6 (2026-12-08, user): "Sí, actualiza Rust" — rustc updated to 1.100.1; `cargo check` OK; `npm run tauri dev` started the app and created `~/Library/Application Support/dev.calendariocomidas.app/calendario.db` with `_sqlx_migrations` (SQLite adapter path executed). L5 blocker closed.
- L7: Independent verifier (sonnet): S1–S7 PASS, no blockers. Nits deferred: tighten `csp` before release; e2e only covers happy path; no unit test for `SqlitePersistence.init()`.
- L8: External review of 39d0ed2: APPROVE WITH NITS. Decision: per-feature repository ports (SQLite + browser impl each, selected via `IS_TAURI`); `SqlitePersistence` will keep the `Database` handle for SQLite repositories (F1). Fix-up by external agent: startup-init tests (mutation without `provideAppInitializer` → 2 failures, restored), port comment, removed Karma debug config, version 0.1.0, Cargo license/repository. Checks: build OK, 10/10 unit, 1/1 e2e, cargo check OK. Deferred: init timeout, DATABASE_URL drift test, tsconfig.e2e, `reuseExistingServer` note, CSP.
