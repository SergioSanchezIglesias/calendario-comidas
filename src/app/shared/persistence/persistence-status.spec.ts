import { TestBed } from '@angular/core/testing';
import { PersistenceStatus } from './persistence-status';
import { Persistence, StorageEngine } from './persistence.port';

class FakePersistence extends Persistence {
  readonly engine: StorageEngine = 'browser';
  constructor(private readonly failure?: Error) {
    super();
  }
  async init(): Promise<void> {
    if (this.failure) throw this.failure;
  }
}

function statusWith(persistence: Persistence): PersistenceStatus {
  TestBed.configureTestingModule({
    providers: [PersistenceStatus, { provide: Persistence, useValue: persistence }],
  });
  return TestBed.inject(PersistenceStatus);
}

describe('PersistenceStatus', () => {
  it('exposes the engine and no error when init succeeds', async () => {
    const status = statusWith(new FakePersistence());

    await status.initialize();

    expect(status.engine).toBe('browser');
    expect(status.error()).toBeNull();
  });

  it('exposes the error message instead of throwing when init fails', async () => {
    const status = statusWith(new FakePersistence(new Error('disk full')));

    await expect(status.initialize()).resolves.toBeUndefined();

    expect(status.error()).toBe('disk full');
  });
});
