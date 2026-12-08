/** Storage engines the app can run on. */
export type StorageEngine = 'sqlite' | 'browser';

/**
 * Persistence port. Adapters hide every Tauri/browser API behind this contract,
 * so the rest of the app never knows where data is stored.
 * Each feature defines its own repository port (e.g. `IngredientRepository`) with a SQLite and a
 * browser implementation, selected with the same `IS_TAURI` factory. From F1 on, `SqlitePersistence`
 * keeps the `Database` handle and shares it only with the SQLite repositories.
 */
export abstract class Persistence {
  abstract readonly engine: StorageEngine;

  /** Prepares the storage (opens the database, checks availability...). */
  abstract init(): Promise<void>;
}
