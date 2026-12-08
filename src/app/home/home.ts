import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PersistenceStatus } from '../shared/persistence/persistence-status';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly status = inject(PersistenceStatus);
}
