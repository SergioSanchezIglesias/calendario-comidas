import { Injectable, inject, signal } from '@angular/core';
import { Persistence } from './persistence.port';

/** Tracks the result of initializing the persistence adapter at startup. */
@Injectable()
export class PersistenceStatus {
  private readonly persistence = inject(Persistence);

  readonly engine = this.persistence.engine;
  readonly error = signal<string | null>(null);

  /** Never throws: a failure is exposed through `error` so the app can still render. */
  async initialize(): Promise<void> {
    try {
      await this.persistence.init();
      this.error.set(null);
    } catch (cause) {
      this.error.set(cause instanceof Error ? cause.message : String(cause));
    }
  }
}
