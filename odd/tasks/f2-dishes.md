# F2 — Dishes
Objective: users create, list, edit and delete dishes made of catalog ingredients with quantities; ingredients used by a dish can no longer be deleted or change unit type.
Branch: `feat/f2-dishes` · Delivery: ask-on-risk · Runners: Vitest (unit), Playwright (e2e), cargo check (Rust).

## Specs
- S1 — Dish model: `id` (string, `crypto.randomUUID()`), `name` (string), `ingredients: DishIngredient[]` where `DishIngredient = { ingredientId: string; quantity: number; unit: Unit }`.
  - Lines reference ingredients by id only; the dish shows the ingredient's current name (renaming an ingredient updates every dish).
  - At most one line per ingredient in a dish. A dish needs at least one ingredient.
- S2 — Units (decision, user): "Número decimal positivo con la unidad del tipo del ingrediente: g o kg, ml o l, o unidades. En las unidades también se admiten decimales. Un ingrediente aparece solo una vez por plato, y su cantidad se puede editar."
  - `Unit = 'g' | 'kg' | 'ml' | 'l' | 'ud'`; units by unit type: `mass` → `g`, `kg`; `volume` → `ml`, `l`; `unit` → `ud`. Default unit when adding a line: `g`, `ml`, `ud`.
  - UI labels: `g` → "g", `kg` → "kg", `ml` → "ml", `l` → "l", `ud` → "ud.".
  - A line whose unit does not belong to its ingredient's unit type is invalid (domain rule).
- S3 — Quantity rules (pure domain functions, unit tested):
  - input is text; accepts a comma or a dot as decimal separator ("0,5" and "0.5" are both 0.5); surrounding spaces ignored.
  - valid: a number greater than 0, at most 3 decimals, at most 100000.
  - messages: empty → "La cantidad es obligatoria."; anything else invalid → "Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales."
  - display with `Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 })` ("0,5", "1.250" for 1250 is fine as es-ES formats it).
- S4 — Dish name rules: same normalization and comparison key as ingredient names (trim, collapse spaces, unique ignoring case and accents), max 80 characters. Move the shared part (normalize + comparison key) to `src/app/shared/domain/names.ts` and make the ingredient name functions use it, without changing ingredient behavior. Messages: "El nombre es obligatorio.", "Máximo 80 caracteres.", "Ya existe un plato con ese nombre.", "Añade al menos un ingrediente.".
- S5 — Repository port `DishRepository` (abstract class in `dishes/domain`, no Tauri/browser/Angular types): `list()`, `create(dish)`, `update(dish)`, `delete(id)`.
  - SQLite: migration version 2 in `src-tauri/src/lib.rs`: table `dishes` (`id TEXT PRIMARY KEY NOT NULL`, `name TEXT NOT NULL`, `name_key TEXT NOT NULL UNIQUE`, `ingredients TEXT NOT NULL CHECK (json_valid(ingredients))`), where `ingredients` is the JSON array of lines.
  - Why a JSON column instead of a `dish_ingredients` table: `tauri-plugin-sql` runs every `execute` on a pooled connection with no transaction carried between calls (verified in `plugins/sql/src/wrapper.rs`), so saving a dish and its lines must be ONE statement to be atomic.
  - Uses the `Database` handle from `SqlitePersistence.database()`; never `Database.load`.
  - Browser: localStorage key `calendario-comidas:dishes` (reuse `STORAGE_NAMESPACE`).
  - Selected with `IS_TAURI`, like `provideIngredients()`.
- S6 — Ingredient usage port (dependency inversion: dishes depend on ingredients, never the reverse):
  - `IngredientUsage` abstract class in `ingredients/domain`: `dishesUsing(ingredientId): Promise<string[]>` → names of the dishes that use it, sorted like the dish list.
  - Implemented in `dishes/` on top of `DishRepository` and provided by `provideDishes()`. `ingredients/` must not import anything from `dishes/`.
- S7 — Guards in `IngredientCatalog` (closes F1 S8):
  - `remove(id)`: if `dishesUsing` is not empty, reject with a domain error and do not delete. UI message: "No se puede eliminar «{ingrediente}»: lo usan estos platos: {plato1}, {plato2}."
  - `update(id, name, unitType)`: if the unit type changes and `dishesUsing` is not empty, reject. UI message: "No se puede cambiar el tipo de unidad de «{ingrediente}»: lo usan estos platos: {plato1}, {plato2}." Renaming is always allowed.
  - Ingredients page: the delete message is shown after closing the confirmation dialog, in a page alert `data-testid="ingredient-in-use"`; the unit type message is shown under the inline edit form.
- S8 — Application service `DishCatalog` (signals): `dishes` (sorted with `localeCompare(…, 'es', { sensitivity: 'base' })`), `load()`, `create(name, lines)`, `update(id, name, lines)`, `remove(id)`. Same error contract as `IngredientCatalog`: rule violations reject with domain errors; repository failures resolve to `false` and set `error`.
- S9 — Page `/platos` (Reactive Forms, standalone, OnPush, signals):
  - list: one row per dish (`data-testid="dish-row"`) with its name and a summary of its lines, e.g. "Arroz 200 g · Tomate 2 ud." (ingredients sorted by name); "Editar" and "Eliminar" per row; empty state "Todavía no hay platos.".
  - when the ingredient catalog is empty: "Primero crea ingredientes." with a link to `/ingredientes`, and no dish form.
  - dish form (used to create and to edit; "Nuevo plato" / "Editar «{plato}»"): name; ingredient lines editor — select an ingredient (only those not yet in the dish), quantity text input (`inputmode="decimal"`), unit select limited to the ingredient's unit type, "Añadir ingrediente"; each line shows the ingredient name with editable quantity and unit and a "Quitar" button; "Guardar" / "Cancelar".
  - delete: confirmation with native `<dialog>`: "¿Eliminar el plato «{plato}»?" with "Eliminar" / "Cancelar".
  - Test hooks: `data-testid="dish-row"`, `data-testid="dish-line"` per line in the form; controls reachable by role + accessible name.
- S10 — Navigation: add "Platos" (`/platos`) to the top nav, after "Ingredientes".
- S11 — Carried from F1 review: disable the submit button while a save is in progress, in the ingredients forms and the dish form (a double click must not leave a validation message on a just-reset form nor send a second save).
- S12 — Tests:
  - unit: quantity rules (comma/dot, decimals, limits, messages), shared name rules (ingredient behavior unchanged), unit-by-type rule, `DishCatalog` (sorting, duplicate name on create/update, own-name update, ≥1 ingredient, one line per ingredient, unit belongs to type, repository error surfaced), `IngredientUsage` implementation, `IngredientCatalog` guards (delete blocked/allowed, unit type change blocked/allowed, rename allowed while in use), browser and SQLite dish repositories (SQLite against a fake `Database`: SQL, parameters, JSON round-trip), dishes page component.
  - e2e (browser): create a dish with two ingredients ("0,5" accepted, shown as "0,5"); duplicate dish name rejected; edit a dish (change quantity, unit, remove a line, add a line); renaming an ingredient shows the new name in the dish; deleting an ingredient used by a dish is blocked with the message listing the dish; changing its unit type is blocked; after deleting the dish, the ingredient can be deleted; double click on "Añadir" (ingredients) creates one ingredient and shows no validation message; data survives a reload.
- Out of scope: calendar, shopping list, servings/scaling, recipe steps, search/filter, UI library, CSP, friendlier repository error messages, "ñ" vs "n" in name keys.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1, S2, S3, S4 | external agent | done (uncommitted) | |
| T2 | S5 | external agent | done (uncommitted) | |
| T3 | S6, S7 | external agent | done (uncommitted) | |
| T4 | S8, S9, S10, S11, S12 | external agent | done (uncommitted) | |

## Log
- L1 (2026-12-09, user): "Correcto, me parece bien así" — accepting: "Número decimal positivo con la unidad del tipo del ingrediente: g o kg, ml o l, o unidades. En las unidades también se admiten decimales. Un ingrediente aparece solo una vez por plato, y su cantidad se puede editar."
- L2: Carried decisions — F1 option A (fixed unit type per ingredient); requirements note: deleting an ingredient used by a dish "avisa y no permite borrar"; F1 S8 deferred both guards to F2.
- L3: Workflow: external agent implements from this document; parent reviews (code + Playwright) and commits.
- L4: T1–T4 evidence (external agent, uncommitted) — RED first for S3 quantity, `DishCatalog` and the `IngredientCatalog` guards (specs did not compile without the domain); then `npm run build` OK, `npm test` 144/144 (F1 had 52), `npm run e2e` 17/17 (85/85 with `--repeat-each=5`), `cargo check` OK. `npm run tauri dev` applied migration 2 to the existing dev database (`_sqlx_migrations`: `1|create_ingredients|1`, `2|create_dishes|1`; `dishes` schema as in S5). The desktop GUI was NOT driven (agent cannot drive the window). Mutation check: with `ignoreRepeatedClick` disabled, the two double-click unit tests fail.
- L5: Decisions taken by the agent — (a) `IngredientCatalog` requires an `IngredientUsage` (not optional, so a missing guard fails loudly); `provideIngredients()` alone no longer builds the catalog, `provideDishes()` supplies the port; ingredient specs use `StubIngredientUsage`. A failing usage check resolves to `false` and sets `error`. (b) Blocked changes reject with `IngredientInUseError(attempted, ingredientName, dishNames)`; lines rules reject with `InvalidDishIngredientsError(problem)`. (c) `DishCatalog` validates lines against `IngredientRepository.list()` (fresh data), also rejecting unknown ingredients and invalid numeric quantities. (d) S11: besides disabling the submit button while saving, the second click of a double click (`event.detail > 1`) is cancelled on submit buttons (`shared/ui/repeated-click.ts`), because with localStorage the save finishes between both clicks and the disabled state alone did not prevent the message. (e) Dish form: the new-line editor preselects the first ingredient not yet in the dish and is hidden when none is left; the form is always visible in "Nuevo plato" mode and "Cancelar" empties it; quantities are loaded into inputs without thousands separator ("12500,5") because a dot is read as decimal separator. (f) Test ids added beyond S9: `dish-name`, `dish-summary`, `dish-line-name`, `dishes-empty`, `dishes-no-ingredients`, `dishes-error`, `name-error`, `quantity-error`, `new-line-error`, `lines-error`, `unit-type-in-use`. (g) "Primero crea ingredientes." is rendered as "Primero <a>crea ingredientes</a>."; lines whose ingredient no longer exists are skipped in the summary and the form (unreachable through the UI because of S7). (h) Migration 2 is appended as `}, Migration {` so the text of migration 1 (and its checksum) stays byte-identical.
- L6: Parent review — code read (domain, quantity rules, shared names, `DishCatalog`, `IngredientUsage` inversion, guards, repositories, migration 2, UI): matches S1–S12; `ingredients/` imports nothing from `dishes/`; migration 1 unchanged. Checks: build OK, 144/144 unit, 17/17 e2e, cargo check OK, dev DB has migrations 1 and 2. Exploratory Playwright run in the browser: "Primero crea ingredientes." without ingredients; empty save shows name and "Añade al menos un ingrediente." messages; units limited by type (Huevo → ud.; Leche → ml/l); "abc" rejected with the quantity message; "1,5" and "0.25" accepted and shown as "1,5"/"0,25"; picker hides ingredients already in the dish; double click on "Guardar" saves one dish with no messages; " TORTILLA " rejected as duplicate; delete and unit-type change of a used ingredient blocked with the dish list; rename shows in the dish summary; edit form loads quantities with comma; data survives reload; no console errors. Approved. Pending: desktop app check by the user.
