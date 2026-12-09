import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { PersistenceStatus } from './shared/persistence/persistence-status';
import { Persistence, StorageEngine } from './shared/persistence/persistence.port';

class FakePersistence extends Persistence {
  readonly engine: StorageEngine = 'sqlite';
  constructor(private readonly failure?: Error) {
    super();
  }
  async init(): Promise<void> {
    if (this.failure) throw this.failure;
  }
}

@Component({ template: '<h1>Página</h1>' })
class StubPage {}

async function renderShell(persistence: Persistence, url = '/platos'): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter([
        { path: '', pathMatch: 'full', redirectTo: 'calendario' },
        { path: 'calendario', component: StubPage },
        { path: 'lista-compra', component: StubPage },
        { path: 'platos', component: StubPage },
        { path: 'ingredientes', component: StubPage },
      ]),
      PersistenceStatus,
      { provide: Persistence, useValue: persistence },
    ],
  });
  await TestBed.inject(PersistenceStatus).initialize();
  const fixture = TestBed.createComponent(App);
  await RouterTestingHarness.create(url);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const links = (shell: HTMLElement): HTMLAnchorElement[] =>
  Array.from(shell.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Principal"] a'));
const text = (element: Element | null): string | undefined =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

describe('App shell', () => {
  it('shows the brand and the links in order: Calendario, Lista de la compra, Platos, Ingredientes', async () => {
    const shell = await renderShell(new FakePersistence());

    expect(text(shell.querySelector('nav'))).toContain('Calendario de Comidas');
    expect(links(shell).map((link) => `${text(link)} → ${link.getAttribute('href')}`)).toEqual([
      'Calendario → /calendario',
      'Lista de la compra → /lista-compra',
      'Platos → /platos',
      'Ingredientes → /ingredientes',
    ]);
  });

  it('marks only the link of the current page with aria-current', async () => {
    const shell = await renderShell(new FakePersistence(), '/platos');

    expect(links(shell).map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
      null,
    ]);
  });

  it('keeps the calendar link current when the URL carries the visible month', async () => {
    const shell = await renderShell(new FakePersistence(), '/calendario?mes=2027-01');

    expect(links(shell).map((link) => link.getAttribute('aria-current'))).toEqual([
      'page',
      null,
      null,
      null,
    ]);
  });

  it('keeps the shopping list link current when the URL carries the range', async () => {
    const shell = await renderShell(
      new FakePersistence(),
      '/lista-compra?desde=2026-12-07&hasta=2026-12-13',
    );

    expect(links(shell).map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      'page',
      null,
      null,
    ]);
  });

  it('shows the storage engine at the bottom of the navigation, with only its name in the test id', async () => {
    const shell = await renderShell(new FakePersistence());

    const engine = shell.querySelector('nav [data-testid="storage-engine"]');
    expect(engine?.textContent).toBe('sqlite');
    expect(text(engine?.parentElement ?? null)).toBe('Almacenamiento: sqlite');
    expect(shell.querySelector('[data-testid="storage-error"]')).toBeNull();
  });

  it('shows the storage error as an alert above the page content', async () => {
    const shell = await renderShell(new FakePersistence(new Error('disk full')));

    const error = shell.querySelector('[data-testid="storage-error"]');
    expect(error?.getAttribute('role')).toBe('alert');
    expect(text(error)).toBe('No se pudo inicializar el almacenamiento: disk full');
    expect(error?.closest('nav')).toBeNull();
    expect(error?.nextElementSibling?.tagName).toBe('ROUTER-OUTLET');
  });
});
