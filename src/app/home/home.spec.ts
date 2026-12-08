import { TestBed } from '@angular/core/testing';
import { PersistenceStatus } from '../shared/persistence/persistence-status';
import { Persistence, StorageEngine } from '../shared/persistence/persistence.port';
import { Home } from './home';

class FakePersistence extends Persistence {
  readonly engine: StorageEngine = 'sqlite';
  constructor(private readonly failure?: Error) {
    super();
  }
  async init(): Promise<void> {
    if (this.failure) throw this.failure;
  }
}

async function renderHome(persistence: Persistence): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [Home],
    providers: [PersistenceStatus, { provide: Persistence, useValue: persistence }],
  });
  await TestBed.inject(PersistenceStatus).initialize();
  const fixture = TestBed.createComponent(Home);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('Home', () => {
  it('shows the app title and the active storage engine', async () => {
    const page = await renderHome(new FakePersistence());

    expect(page.querySelector('h1')?.textContent).toContain('Calendario de Comidas');
    expect(page.querySelector('[data-testid="storage-engine"]')?.textContent?.trim()).toBe('sqlite');
    expect(page.querySelector('[data-testid="storage-error"]')).toBeNull();
  });

  it('shows the storage error when initialization failed', async () => {
    const page = await renderHome(new FakePersistence(new Error('disk full')));

    expect(page.querySelector('[data-testid="storage-error"]')?.textContent).toContain('disk full');
  });
});
