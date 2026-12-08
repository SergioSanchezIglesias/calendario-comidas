import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PersistenceStatus } from './persistence-status';
import { IS_TAURI, providePersistence } from './persistence.providers';
import { Persistence, StorageEngine } from './persistence.port';

class FakePersistence extends Persistence {
  readonly engine: StorageEngine = 'browser';
  initCalls = 0;
  constructor(private readonly failure?: Error) {
    super();
  }
  async init(): Promise<void> {
    this.initCalls++;
    if (this.failure) throw this.failure;
  }
}

function persistenceFor(isTauri: boolean): Persistence {
  TestBed.configureTestingModule({
    providers: [providePersistence(), { provide: IS_TAURI, useValue: () => isTauri }],
  });
  return TestBed.inject(Persistence);
}

/** Runs the app initializers registered by `providePersistence()` against a fake adapter. */
async function initializeAppWith(persistence: Persistence): Promise<void> {
  TestBed.configureTestingModule({
    providers: [providePersistence(), { provide: Persistence, useValue: persistence }],
  });
  await TestBed.inject(ApplicationInitStatus).donePromise;
}

describe('providePersistence', () => {
  it('uses the browser adapter outside Tauri', () => {
    expect(persistenceFor(false).engine).toBe('browser');
  });

  it('uses the SQLite adapter inside Tauri', () => {
    expect(persistenceFor(true).engine).toBe('sqlite');
  });

  it('initializes the storage exactly once during app initialization', async () => {
    const persistence = new FakePersistence();

    await initializeAppWith(persistence);

    expect(persistence.initCalls).toBe(1);
    expect(TestBed.inject(PersistenceStatus).error()).toBeNull();
  });

  it('completes app initialization and exposes the error when init rejects', async () => {
    const persistence = new FakePersistence(new Error('disk full'));

    await expect(initializeAppWith(persistence)).resolves.toBeUndefined();

    expect(persistence.initCalls).toBe(1);
    expect(TestBed.inject(PersistenceStatus).error()).toBe('disk full');
  });
});
