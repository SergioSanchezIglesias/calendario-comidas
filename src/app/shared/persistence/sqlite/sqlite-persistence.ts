import type Database from '@tauri-apps/plugin-sql';
import { Persistence, StorageEngine } from '../persistence.port';

/** Must match `DATABASE_URL` in `src-tauri/src/lib.rs`, where migrations are registered. */
export const DATABASE_URL = 'sqlite:calendario.db';

type DatabaseLoader = (url: string) => Promise<Database>;

/** The only place that opens the database. */
const loadWithTauriPlugin: DatabaseLoader = async (url) => {
  // Loaded lazily so the browser build never evaluates the Tauri plugin.
  const { default: Database } = await import('@tauri-apps/plugin-sql');
  return Database.load(url);
};

/** SQLite adapter, only usable inside the Tauri desktop app. */
export class SqlitePersistence extends Persistence {
  readonly engine: StorageEngine = 'sqlite';
  private handle: Database | null = null;

  /** @param load replaceable in tests, which run without the Tauri runtime. */
  constructor(private readonly load: DatabaseLoader = loadWithTauriPlugin) {
    super();
  }

  async init(): Promise<void> {
    // Loading the database also applies the pending migrations registered in Rust.
    this.handle = await this.load(DATABASE_URL);
  }

  /** The open database, for SQLite repositories only. Throws when called before `init()` succeeded. */
  database(): Database {
    if (!this.handle) throw new Error('The SQLite database is not open: init() has not completed.');
    return this.handle;
  }
}
