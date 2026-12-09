import {
  dateParts,
  daysInMonth,
  isLocalDate,
  localDate,
  localDateOf,
} from '../../calendar/domain/local-date';

/** Days from `from` to `to`, both included, as local `'YYYY-MM-DD'` dates. */
export interface DateRange {
  readonly from: string;
  readonly to: string;
}

/** The local date `days` after (or before, when negative) the given one. */
function addDays(date: string, days: number): string {
  const { year, month, day } = dateParts(date);
  // Local parts in, local parts out: the day overflow is resolved by `Date`, never through UTC.
  return localDateOf(new Date(year, month - 1, day + days));
}

function localInstant(date: string): Date {
  const { year, month, day } = dateParts(date);
  return new Date(year, month - 1, day);
}

/** "Esta semana": the Monday to Sunday week of today. */
export function thisWeek(today: string): DateRange {
  // getDay() is 0 for Sunday; shifted so Monday is 0.
  const daysSinceMonday = (localInstant(today).getDay() + 6) % 7;
  const from = addDays(today, -daysSinceMonday);
  return { from, to: addDays(from, 6) };
}

/** "Semana que viene": the Monday to Sunday week after the one of today. */
export function nextWeek(today: string): DateRange {
  return thisWeek(addDays(thisWeek(today).to, 1));
}

/** "Este mes": day 1 to the last day of the month of today. */
export function thisMonth(today: string): DateRange {
  const { year, month } = dateParts(today);
  return { from: localDate(year, month, 1), to: localDate(year, month, daysInMonth(year, month)) };
}

/**
 * The range of the `?desde=` and `?hasta=` URL parameters; this week when either is missing or
 * is not a date. The order of the two dates is not checked here (see `isOrdered`).
 */
export function parseRange(
  from: string | null | undefined,
  to: string | null | undefined,
  today: string,
): DateRange {
  return from && to && isLocalDate(from) && isLocalDate(to) ? { from, to } : thisWeek(today);
}

/** Whether "Desde" is not after "Hasta". */
export function isOrdered({ from, to }: DateRange): boolean {
  return from <= to;
}

export function isSameRange(a: DateRange, b: DateRange): boolean {
  return a.from === b.from && a.to === b.to;
}

const DAY = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/** The title of a range: "Del 7 dic 2026 al 13 dic 2026". */
export function rangeTitle({ from, to }: DateRange): string {
  return `Del ${DAY.format(localInstant(from))} al ${DAY.format(localInstant(to))}`;
}
