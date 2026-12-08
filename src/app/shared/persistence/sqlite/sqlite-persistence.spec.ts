import type Database from '@tauri-apps/plugin-sql';
import { DATABASE_URL, SqlitePersistence } from './sqlite-persistence';

describe('SqlitePersistence', () => {
  it('refuses to hand out the database before init() has completed', () => {
    expect(() => new SqlitePersistence().database()).toThrow('The SQLite database is not open');
  });

  it('opens the app database on init() and hands out that handle afterwards', async () => {
    const handle = {} as Database;
    const openedUrls: string[] = [];
    const persistence = new SqlitePersistence(async (url) => {
      openedUrls.push(url);
      return handle;
    });

    await persistence.init();

    expect(persistence.database()).toBe(handle);
    expect(openedUrls).toEqual([DATABASE_URL]);
    expect(DATABASE_URL).toBe('sqlite:calendario.db');
  });

  it('keeps refusing the database when opening it failed', async () => {
    const persistence = new SqlitePersistence(async () => {
      throw new Error('cannot open');
    });

    await expect(persistence.init()).rejects.toThrow('cannot open');

    expect(() => persistence.database()).toThrow('The SQLite database is not open');
  });
});
