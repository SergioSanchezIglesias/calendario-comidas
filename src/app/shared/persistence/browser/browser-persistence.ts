import { Persistence, StorageEngine } from '../persistence.port';

/** Prefix for every key this app writes to localStorage. */
export const STORAGE_NAMESPACE = 'calendario-comidas:';

/** localStorage adapter, used when the app runs in a regular browser (development and e2e tests). */
export class BrowserPersistence extends Persistence {
  readonly engine: StorageEngine = 'browser';

  constructor(private readonly storage: Storage = globalThis.localStorage) {
    super();
  }

  async init(): Promise<void> {
    const probeKey = `${STORAGE_NAMESPACE}probe`;
    this.storage.setItem(probeKey, '1');
    this.storage.removeItem(probeKey);
  }
}
