import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="nav" aria-label="Principal">
      <a
        routerLink="/"
        routerLinkActive="nav__link--active"
        ariaCurrentWhenActive="page"
        [routerLinkActiveOptions]="{ exact: true }"
        >Inicio</a
      >
      <a routerLink="/ingredientes" routerLinkActive="nav__link--active" ariaCurrentWhenActive="page"
        >Ingredientes</a
      >
      <a routerLink="/platos" routerLinkActive="nav__link--active" ariaCurrentWhenActive="page"
        >Platos</a
      >
    </nav>
    <router-outlet />
  `,
  styles: `
    .nav {
      display: flex;
      gap: 1rem;
      max-width: 48rem;
      margin: 0 auto;
      padding: 1rem 2rem 0;
    }

    .nav__link--active {
      font-weight: bold;
    }
  `,
})
export class App {}
