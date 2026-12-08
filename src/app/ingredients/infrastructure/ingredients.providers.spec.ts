import { TestBed } from '@angular/core/testing';
import { IS_TAURI, providePersistence } from '../../shared/persistence/persistence.providers';
import { Persistence } from '../../shared/persistence/persistence.port';
import { SqlitePersistence } from '../../shared/persistence/sqlite/sqlite-persistence';
import { IngredientRepository } from '../domain/ingredient.repository';
import { BrowserIngredientRepository } from './browser/browser-ingredient.repository';
import { provideIngredients } from './ingredients.providers';
import { SqliteIngredientRepository } from './sqlite/sqlite-ingredient.repository';

function repositoryFor(isTauri: boolean): IngredientRepository {
  TestBed.configureTestingModule({
    providers: [
      providePersistence(),
      provideIngredients(),
      { provide: IS_TAURI, useValue: () => isTauri },
    ],
  });
  return TestBed.inject(IngredientRepository);
}

describe('provideIngredients', () => {
  it('uses the browser repository outside Tauri', () => {
    expect(repositoryFor(false)).toBeInstanceOf(BrowserIngredientRepository);
  });

  it('uses the SQLite repository inside Tauri', () => {
    expect(repositoryFor(true)).toBeInstanceOf(SqliteIngredientRepository);
  });

  it('reads from the same SqlitePersistence that the app initializes at startup', () => {
    repositoryFor(true);

    expect(TestBed.inject(Persistence)).toBe(TestBed.inject(SqlitePersistence));
  });

  it('fails with a clear error when the SQLite database could not be opened', async () => {
    // Outside the Tauri runtime `init()` fails, so the handle never exists.
    await expect(repositoryFor(true).list()).rejects.toThrow('The SQLite database is not open');
  });
});
