# calendario-comidas

Desktop app to plan weekly/monthly meals and generate the shopping list from the plan.
Built with [Tauri 2](https://tauri.app) and [Angular](https://angular.dev); data is stored locally (SQLite), with no accounts.

## Prerequisites

- Node.js and npm
- Rust (stable, 1.94 or newer) — `rustup update stable`
- macOS: Xcode Command Line Tools
- Playwright browser for e2e tests (once): `npx playwright install chromium`

## Commands

| Command | What it does |
|---------|--------------|
| `npm install` | Install dependencies |
| `npm start` | Run the Angular app in the browser at http://localhost:4200 (uses localStorage) |
| `npm run tauri dev` | Run the desktop app (uses SQLite) |
| `npm test` | Unit tests (Vitest, single run) |
| `npm run e2e` | End-to-end tests (Playwright, in the browser) |
| `npm run build` | Production build of the frontend |
| `npm run tauri build` | Build the desktop installer |

## Architecture

- `src/app/shared/persistence/` — persistence port (`Persistence`) with two adapters:
  - `sqlite/` — `tauri-plugin-sql`, used inside the desktop app.
  - `browser/` — `localStorage`, used in the browser (development and e2e tests).
  The adapter is chosen at startup with `isTauri()`.
- `src-tauri/` — Tauri shell. SQLite migrations are registered in `src-tauri/src/lib.rs`.
