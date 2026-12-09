import { Injectable } from '@angular/core';

/**
 * Opens the system print dialog for the current page. What is printed is decided by the
 * `@media print` styles of the page; this wrapper only exists so tests can replace the dialog.
 *
 * In the desktop app on macOS, Tauri replaces `window.print` with a command that needs the
 * `core:webview:allow-print` permission (see `src-tauri/capabilities/default.json`).
 */
@Injectable({ providedIn: 'root' })
export class Printer {
  print(): void {
    window.print();
  }
}
