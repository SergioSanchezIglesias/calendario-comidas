import { InjectionToken } from '@angular/core';
import { localDateOf } from '../domain/local-date';

/** The clock of the calendar: answers today's local date, `'YYYY-MM-DD'`. Replaceable in tests. */
export const TODAY = new InjectionToken<() => string>('TODAY', {
  providedIn: 'root',
  factory: () => () => localDateOf(new Date()),
});
