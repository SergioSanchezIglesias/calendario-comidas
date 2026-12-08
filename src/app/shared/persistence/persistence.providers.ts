import {
  EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { isTauri } from '@tauri-apps/api/core';
import { BrowserPersistence } from './browser/browser-persistence';
import { PersistenceStatus } from './persistence-status';
import { Persistence } from './persistence.port';
import { SqlitePersistence } from './sqlite/sqlite-persistence';

/** Detects whether the app runs inside Tauri. Overridable in tests. */
export const IS_TAURI = new InjectionToken<() => boolean>('IS_TAURI', {
  providedIn: 'root',
  factory: () => isTauri,
});

/** Registers the persistence adapter for the current runtime and initializes it at startup. */
export function providePersistence(): EnvironmentProviders {
  return makeEnvironmentProviders([
    // Own token so SQLite repositories can reach the database handle; only created inside Tauri.
    { provide: SqlitePersistence, useFactory: () => new SqlitePersistence() },
    {
      provide: Persistence,
      useFactory: () => (inject(IS_TAURI)() ? inject(SqlitePersistence) : new BrowserPersistence()),
    },
    PersistenceStatus,
    provideAppInitializer(() => inject(PersistenceStatus).initialize()),
  ]);
}
