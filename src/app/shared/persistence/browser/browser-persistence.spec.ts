import { BrowserPersistence, STORAGE_NAMESPACE } from './browser-persistence';

describe('BrowserPersistence', () => {
  afterEach(() => localStorage.clear());

  it('initializes without leaving data behind', async () => {
    const persistence = new BrowserPersistence(localStorage);

    await persistence.init();

    expect(persistence.engine).toBe('browser');
    expect(Object.keys(localStorage).filter((key) => key.startsWith(STORAGE_NAMESPACE))).toEqual([]);
  });

  it('fails when localStorage is not writable', async () => {
    const readOnly = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    } as unknown as Storage;

    await expect(new BrowserPersistence(readOnly).init()).rejects.toThrow('QuotaExceededError');
  });
});
