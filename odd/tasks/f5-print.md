# F5 — Print
Objective: print the visible month of the calendar and the shopping list from the app, through the system print dialog (which also offers "save as PDF").
Branch: `feat/f5-print` · Delivery: ask-on-risk · Runners: Vitest (unit), Playwright (e2e), cargo check (Rust).

## Specs
- S1 — Printing mechanism (decision, user: "Con imprimir desde la app me vale"):
  - A "Imprimir" button calls `window.print()` through a small injectable wrapper (e.g. `shared/ui/printer.ts`, `providedIn: 'root'`) so unit tests can replace it. No PDF generation, no new dependency.
  - Tauri: on macOS, Tauri 2.13 replaces `window.print()` with `invoke('plugin:webview|print')` (`tauri-2.13.0/src/webview/scripts/print.js`), which needs the permission `core:webview:allow-print`; it is **not** in `core:default`. Add exactly that permission to `src-tauri/capabilities/default.json`. No other Tauri/Rust change.
  - What gets printed is decided only with CSS `@media print` on the existing pages (no separate print route, no new window).
- S2 — Calendar print (decision, user, accepting: "el mes visible, con su título (por ejemplo "Diciembre 2026") y la cuadrícula con los nombres de los platos de cada día. Sin menú lateral, sin panel de platos y sin botones. Página en horizontal."):
  - Button "Imprimir" in the calendar header, next to the month navigation. Always enabled.
  - Printed: the month title (`planner.label()`, e.g. "Diciembre 2026"), the weekday header and the weeks of the visible month with the dish names of each day, reusing the existing presentational `MonthGrid` as is (its inputs/outputs do not change).
  - Not printed: the app nav, the dishes panel, the month navigation and "Imprimir" buttons, the remove buttons of the chips, alerts, the "today" highlight.
  - Dish names are printed in full (wrap to several lines instead of the on-screen ellipsis). Chips keep their colors (`print-color-adjust: exact`) and stay readable in black-and-white (text dark, visible border).
  - The whole month (up to 6 weeks) fits on **one A4 landscape page**; rows break inside the page, never across pages.
- S3 — Shopping list print (decision, user, accepting: "el título con el rango de fechas y solo las líneas marcadas, con las cantidades editadas, como al copiar. Cada línea lleva una casilla vacía para tacharla en la tienda. Página en vertical."):
  - Button "Imprimir" in the footer, next to "Copiar lista", with the same enabled rule as "Copiar lista" (`canCopy`: at least one checked line and no invalid edited quantity).
  - Printed: "Lista de la compra" and the range title (e.g. "Del 7 dic 2026 al 13 dic 2026"), then one row per **checked** line in list order: an empty square checkbox drawn with CSS (not an `<input>`), the ingredient name and the quantity to buy (the edited quantity when edited), e.g. "☐ Arroz — 1,2 kg". The quantity text must be exactly the one used by "Copiar lista" (reuse the same formatting from `shopping/domain/shopping-text.ts` or the item data it uses; do not duplicate the formatting rule).
  - Not printed: the app nav, the range card (dates, presets), the toolbar, the interactive list (checkboxes, inputs, unit selects, "Restablecer", sources, computed totals), the footer, alerts, the copy fallback.
  - A4 portrait. A long list continues on the next page without cutting a row in half.
- S4 — Page orientation is per page: landscape only for the calendar, portrait only for the shopping list. Put each `@page` rule where it is only active while its page is shown (e.g. the page component's styles, which Angular removes on destroy; verify it) — printing the shopping list after visiting the calendar must not be landscape.
- S5 — Global print styles (`src/styles.scss`): hide `.shell__nav`, remove the shell's nav offset/background so the content uses the full page width, white background, no shadows. Other pages (Platos, Ingredientes) need no print support and get no "Imprimir" button.
- S6 — Tests:
  - unit: calendar page "Imprimir" calls the printer wrapper once; shopping page "Imprimir" calls it once, is disabled when no line is checked and when an edited quantity is invalid; the shopping print block lists only checked lines with the edited quantity (same text as the copy for the same state).
  - e2e (browser, clock fixed, `window.print` stubbed with `page.addInitScript` to count calls): clicking "Imprimir" on each page calls `window.print` once. With `page.emulateMedia({ media: 'print' })`: calendar — nav, dishes panel and every `button` are hidden, the grid and the month title are visible, a long dish name is not truncated (its chip text is fully visible / `text-overflow` not applied); shopping list — nav, range card and the interactive list are hidden, the print block shows only the checked lines with the edited quantity. Existing e2e keep passing.
  - Desktop check (manual, report in the summary): in `npm run tauri dev` on macOS, "Imprimir" opens the system print dialog on both pages and the preview shows landscape calendar / portrait list.
- Out of scope: PDF generation, printing other pages, print settings UI, the F3 drag-and-drop refactor (L11 of F3), the F4 nits.

## Tasks
| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1, S4, S5 | external agent | done | (see L4) |
| T2 | S2 | external agent | done | (see L4) |
| T3 | S3, S6 | external agent | done | (see L4) |

## Log
- L1 (2026-12-09, user): "Con imprimir desde la app me vale" — then "Me encaja, dame el prompt de F5", accepting the proposal quoted in S2 and S3 and the "Imprimir" button on each screen "junto a las acciones que ya existen".
- L2: Parent verification — `tauri-2.13.0/src/webview/plugin.rs:198` ("window.print works on Linux/Windows; need to use the API on macOS") injects `scripts/print.js` (`window.print = () => invoke('plugin:webview|print')`); `core:webview:allow-print` is not in the webview default set. Wry 0.58.2 runs `printOperationWithPrintInfo` as a window modal (macOS 11+).
- L3: Risk note — adding a Tauri capability permission is high-risk item 2 (permissions); the review assessment of the commit must be escalated with it.
- L4: Parent review — code read: `Printer` wrapper (`shared/ui/printer.ts`), "Imprimir" on both pages (shopping disabled with `canCopy`), print block fed by the same `buyEntries` as "Copiar lista" (no duplicated formatting), `@page` in each page component's styles, global print rules in `src/styles.scss`, only `core:webview:allow-print` added under `src-tauri/`. Checks: build OK (initial 431.6 kB), 301/301 unit, 35/35 e2e, cargo check OK. Exploratory Chromium run (clock 2026-12-09): calendar PDF 1 page A4 landscape (841.9×595 pt) with full long dish names, colors, no nav/panel/buttons; shopping PDF 1 page A4 portrait with title, range and only checked lines with the edited quantity ("Arroz — 1,5 kg", Aceite unchecked absent); the active `@page` rule switches landscape → portrait → landscape when navigating calendar → list → calendar; "Imprimir" disabled with an invalid quantity; no console errors. Approved.
- L5: RDD — assessment escalated with item 2 (high, review_due); user granted consent; lens review-risk approved with no findings (the permission is scoped to the native print dialog, no XSS path in the print block); acknowledged, lineage review-976ed4b2b91be58b.
