/** Storage engines the app can run on. */
export type StorageEngine = 'sqlite' | 'browser';

/**
 * Persistence port. Adapters hide every Tauri/browser API behind this contract,
 * so the rest of the app never knows where data is stored.
 * Domain repositories (ingredients, dishes...) are added per feature on top of it.
 */
export abstract class Persistence {
  abstract readonly engine: StorageEngine;

  /** Prepares the storage (opens the database, checks availability...). */
  abstract init(): Promise<void>;
}
