import { TestBed } from '@angular/core/testing';
import { IS_TAURI, providePersistence } from './persistence.providers';
import { Persistence } from './persistence.port';

function persistenceFor(isTauri: boolean): Persistence {
  TestBed.configureTestingModule({
    providers: [providePersistence(), { provide: IS_TAURI, useValue: () => isTauri }],
  });
  return TestBed.inject(Persistence);
}

describe('providePersistence', () => {
  it('uses the browser adapter outside Tauri', () => {
    expect(persistenceFor(false).engine).toBe('browser');
  });

  it('uses the SQLite adapter inside Tauri', () => {
    expect(persistenceFor(true).engine).toBe('sqlite');
  });
});
