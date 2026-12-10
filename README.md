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

## Download and install

Installers are published on the [GitHub Releases](../../releases) page:

- macOS (Apple Silicon): the `.dmg` file, e.g. `Calendario.de.Comidas_<version>_aarch64.dmg`
- Windows (x64): the `-setup.exe` file, e.g. `Calendario.de.Comidas_<version>_x64-setup.exe`

The installers are not signed with a paid certificate, so the operating system warns on the first launch:

- **macOS**: open the `.dmg` and drag the app to Applications. The first launch is blocked; go to
  System Settings → Privacy & Security, scroll to the message about "Calendario de Comidas" and
  click **Open Anyway**. This is needed only once.
- **Windows**: SmartScreen shows "Windows protected your PC"; click **More info** → **Run anyway**.
  Windows 11 with Smart App Control turned on blocks unsigned apps and offers no bypass, so the
  app cannot be installed on those PCs.

Each install keeps its own local database on that computer. Nothing is synced between computers
or accounts.

## Publishing a release

1. Set the same new version in `package.json`, `src-tauri/Cargo.toml` and
   `src-tauri/tauri.conf.json` (then run `npm install` and `cargo check` in `src-tauri/` so both
   lock files follow), and merge it into `main`.
2. On GitHub, open the **Actions** tab, choose the **Release** workflow and click **Run workflow**.
   It builds the macOS and Windows installers on standard GitHub-hosted runners and uploads them
   to a **draft** release tagged `v<version>` (taken from `tauri.conf.json`).
3. Open the draft on the Releases page, review the notes and the attached installers, and publish it.

To build the macOS installer locally: `npm run tauri build -- --bundles app,dmg`. The DMG step
styles the disk image through Finder, so the terminal needs the Automation permission to control
Finder (or run it with `CI=true` to skip that styling, as GitHub Actions does).

## Architecture

- `src/app/shared/persistence/` — persistence port (`Persistence`) with two adapters:
  - `sqlite/` — `tauri-plugin-sql`, used inside the desktop app.
  - `browser/` — `localStorage`, used in the browser (development and e2e tests).
  The adapter is chosen at startup with `isTauri()`.
- `src-tauri/` — Tauri shell. SQLite migrations are registered in `src-tauri/src/lib.rs`.
  The webview runs under a restrictive Content Security Policy (`app.security.csp` in
  `src-tauri/tauri.conf.json`). It is applied only to the built app, not to `npm run tauri dev`,
  which loads the Angular dev server directly; check CSP changes with `npm run tauri build -- --debug`.
