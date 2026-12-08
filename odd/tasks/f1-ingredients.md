# F1 — Ingredient catalog
Objective: users create, list, edit and delete ingredients; each ingredient has a fixed unit type used later by dishes and the shopping list.
Branch: `feat/f1-ingredients` · Delivery: ask-on-risk · Runners: Vitest (unit), Playwright (e2e), cargo check (Rust).

## Specs
- S1 — Ingredient model: `id` (string, `crypto.randomUUID()`), `name` (string), `unitType` (`'mass' | 'volume' | 'unit'`).
  - UI labels: `mass` → "Peso (g, kg)", `volume` → "Volumen (ml, l)", `unit` → "Unidades".
  - Decision (user, option A): "Tipo de unidad fijo por ingrediente". Dishes (F2) will pick a unit inside this type (g/kg, ml/l, unidades), so the shopping list always shows one line per ingredient.
- S2 — Name rules (pure domain functions, unit tested):
  - trimmed, inner whitespace collapsed to one space; required; max 60 characters after trimming.
  - unique ignoring case and accents: "Azúcar", "azucar" and " AZÚCAR " are the same name. Comparison key = trimmed, collapsed, lower-cased, accents removed (`normalize('NFD')` + strip combining marks).
  - the name is stored as typed (after trim/collapse), not as the comparison key.
- S3 — Repository port `IngredientRepository` (abstract class, no Tauri/browser types): `list()`, `create(ingredient)`, `update(ingredient)`, `delete(id)`, all async.
  - SQLite implementation: uses the `Database` handle kept by `SqlitePersistence` (add a method that returns the handle after `init()`, and throws if called before). Never call `Database.load` anywhere else.
  - Browser implementation: localStorage key `calendario-comidas:ingredients` holding a JSON array; reuse `STORAGE_NAMESPACE` from `browser-persistence.ts`.
  - Selected with the same `IS_TAURI` token as `providePersistence()`.
- S4 — SQLite migration version 1 in `src-tauri/src/lib.rs` (`migrations()`): table `ingredients` (`id TEXT PRIMARY KEY NOT NULL`, `name TEXT NOT NULL`, `name_key TEXT NOT NULL UNIQUE`, `unit_type TEXT NOT NULL CHECK (unit_type IN ('mass','volume','unit'))`). `name_key` is the S2 comparison key, as a database backstop for uniqueness.
- S5 — Application service `IngredientCatalog` (signals): `ingredients` (sorted alphabetically with `localeCompare(…, 'es', { sensitivity: 'base' })`), `load()`, `create(name, unitType)`, `update(id, name, unitType)`, `remove(id)`.
  - create/update reject a duplicate name (S2) with a domain error; the UI shows "Ya existe un ingrediente con ese nombre." Editing an ingredient keeping its own name is not a duplicate.
  - Repository failures surface as an error message, never an unhandled rejection.
- S6 — Page `/ingredientes` (Reactive Forms, standalone, OnPush, signals):
  - create form: name input + unit type select + "Añadir" button. Validation messages: "El nombre es obligatorio.", "Máximo 60 caracteres.", and the duplicate message from S5.
  - list: one row per ingredient with its name and unit type label; empty state "Todavía no hay ingredientes.".
  - edit: per row "Editar" switches the row to an inline form (same validation) with "Guardar" / "Cancelar".
  - delete: per row "Eliminar" opens a confirmation (native `<dialog>`): "¿Eliminar «{nombre}»?" with "Eliminar" / "Cancelar".
  - Test hooks: `data-testid="ingredient-row"` per row; buttons and inputs reachable by role + accessible name.
- S7 — Navigation: a minimal top nav in the app shell with links "Inicio" (`/`) and "Ingredientes" (`/ingredientes`); active link marked with `aria-current="page"`. Home keeps the storage indicator from F0.
- S8 — Deleting/changing unit type of an ingredient used by dishes is blocked in F2 (dishes do not exist yet). In F1 delete is always allowed after confirmation. Leave a short comment in `IngredientCatalog.remove` pointing to F2.
- S9 — Tests:
  - unit: S2 rules (including the accent/case examples), `IngredientCatalog` (sorting, duplicate on create and on update, own-name update allowed, repository error surfaced), browser repository (round-trip, starts empty, ignores other keys), SQLite repository against a fake `Database` (asserts SQL parameters and row mapping), page component (validation messages, create, edit, delete confirm/cancel).
  - e2e (browser): create two ingredients and see them sorted; duplicate "azucar" after "Azúcar" shows the duplicate message; edit name and unit type; delete with confirm removes the row, cancel keeps it; data survives a page reload.
- Out of scope: dishes, calendar, shopping list, quantities, UI library, styling beyond a clean minimal layout, CSP, search/filter.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1, S2 | external agent | done (unit green) | |
| T2 | S3, S4 | external agent | done (unit green, cargo check OK, migration 1 applied by `tauri dev`) | |
| T3 | S5, S8 | external agent | done (unit green) | |
| T4 | S6, S7, S9 | external agent | done (52 unit + 7 e2e green) | |

## Log
- L1 (2026-12-08, user): "La rama Oriquín, desde ahí creas la PR hacia Main, lo mergeas y borres esta rama, y desde Main empezamos a crear la segunda, la primera fase, F1."
- L2 (2026-12-08, user): "A, dame el prompt de F1" — option A: fixed unit type per ingredient (mass / volume / unit).
- L3: Workflow: external agent implements from this document; parent reviews (code + Playwright) and commits.
- L4: Product rules carried from the requirements note: shared ingredient catalog selected from dishes; deleting an ingredient used by a dish must warn and be blocked (F2, see S8).
- L5: T1–T4 evidence (external agent, uncommitted) — RED first for S2 and `IngredientCatalog` (specs did not compile without the domain); then `npm run build` OK, `npm test` 49/49 (F0 had 10), `npm run e2e` 7/7 (105/105 with `--repeat-each=15`), `cargo check` OK. `npm run tauri dev` started and applied migration 1 (`_sqlx_migrations`: `1|create_ingredients|1`, table `ingredients` present); the create → close → reopen GUI check was NOT done (agent cannot drive the window).
- L6: Decisions taken by the agent — (a) `IngredientCatalog.create/update` reject with `InvalidIngredientNameError` / `DuplicateIngredientNameError`; repository failures resolve to `false` and set `error` ("No se pudieron cargar los ingredientes: …", "No se pudo guardar el ingrediente: …", "No se pudo eliminar el ingrediente: …"). (b) `providePersistence()` now registers `SqlitePersistence` under its own token so SQLite repositories can inject it. (c) `provideIngredients()` is registered in `app.config.ts` (the catalog is shared with dishes in F2). (d) Accent stripping follows S2 literally, so "ñ" equals "n" ("Caña" = "Cana").
- L7: e2e flake found and fixed in the test — text typed between the creation of the page and its first change detection (one frame, zoneless) is overwritten when Reactive Forms binds the initial value; reproduced 11/30 under parallel load, also with `ng serve --no-hmr`. The e2e `beforeEach` now waits for the empty state before typing. Not reachable by a human; no app change.
- L8: Independent verifier (`Risk: item 1`, migration): S1–S9 PASS, no blockers; migration 1 matches S4 and its checksum matches the one applied to the dev database. Findings addressed: tests now fail when `Persistence` and the SQLite repository get different `SqlitePersistence` instances, when `init()` drops the handle (`SqlitePersistence` takes a replaceable loader; `Database.load` still in one place) and when the sort loses the `'es'` locale (Ñ after N) — each mutation observed failing 1 test, restored; 52/52 unit, 7/7 e2e, build OK. Open (user decision, deviates from the literal S4): `id TEXT PRIMARY KEY` accepts NULL in SQLite; `NOT NULL` can only be added before the migration is committed.
- L9 (2026-12-08, user): "Añadir NOT NULL y borrar la BD de desarrollo" — S4 rewritten to `id TEXT PRIMARY KEY NOT NULL` (SQLite allows NULL in a non-INTEGER primary key otherwise); the empty dev database was deleted because the applied checksum no longer matched, and `tauri dev` recreated it with the new migration 1.
- L10: Independent verifier, second pass on the delta (`Risk: item 1`): migration 1 with `id TEXT PRIMARY KEY NOT NULL` matches the rewritten S4, a NULL id is rejected, repository SQL works against it and the recreated dev database holds this schema with a matching checksum; mutations M1/M2/M3 each fail 1 test; build OK, 52/52 unit, 7/7 e2e, cargo check OK. No new findings. Still not verified: the create → close → reopen check in the desktop GUI.
- L11: Parent review — code read (domain, catalog, repositories, providers, migration, UI): matches S1–S9. Checks: build OK, 52/52 unit, 7/7 e2e, cargo check OK. Exploratory Playwright run in the browser: required/max-length messages, whitespace normalization, 'es' sorting (ñ between L and T), duplicate " AZUCAR " rejected on create and on edit, message cleared on retype, double-click "Añadir" creates one row, Escape closes the delete dialog without deleting, corrupt localStorage shows the load error, no console errors. Approved. Nits (deferred): a double-click on "Añadir" leaves "El nombre es obligatorio." on the just-reset form (disable the button while saving would fix it and avoid a UNIQUE error in SQLite); repository error details are shown raw; "ñ" compares equal to "n" (S2 literal). Pending: create → close → reopen check in the desktop app (user).
