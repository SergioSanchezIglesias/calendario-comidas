import { Persistence, StorageEngine } from '../persistence.port';

/** Must match `DATABASE_URL` in `src-tauri/src/lib.rs`, where migrations are registered. */
export const DATABASE_URL = 'sqlite:calendario.db';

/** SQLite adapter, only usable inside the Tauri desktop app. */
export class SqlitePersistence extends Persistence {
  readonly engine: StorageEngine = 'sqlite';

  async init(): Promise<void> {
    // Loaded lazily so the browser build never evaluates the Tauri plugin.
    // Loading the database also applies the pending migrations registered in Rust.
    const { default: Database } = await import('@tauri-apps/plugin-sql');
    await Database.load(DATABASE_URL);
  }
}
