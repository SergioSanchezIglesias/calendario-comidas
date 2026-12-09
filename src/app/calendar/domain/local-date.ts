/**
 * Calendar days are plain local date strings, `'YYYY-MM-DD'`, built from year, month and day
 * numbers. They never go through UTC (`toISOString()` would shift the day in most time zones).
 */

/** A month of a year. `month` is 1 (January) to 12 (December). */
export interface YearMonth {
  readonly year: number;
  readonly month: number;
}

const pad = (value: number, length: number): string => String(value).padStart(length, '0');

/** The local date of the given day; `month` is 1 to 12. */
export function localDate(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** The local calendar day of an instant, read with the local getters of `Date`. */
export function localDateOf(instant: Date): string {
  return localDate(instant.getFullYear(), instant.getMonth() + 1, instant.getDate());
}

/** Number of days of the month (28 to 31), with the Gregorian leap year rule. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** The year, month and day numbers of a local date string, without checking them. */
export function dateParts(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

/** Whether the text is a `'YYYY-MM-DD'` date that exists in the calendar. */
export function isLocalDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const { year, month, day } = dateParts(text);
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** The month of a local date. */
export function yearMonthOf(date: string): YearMonth {
  const { year, month } = dateParts(date);
  return { year, month };
}

/** Reads a `'YYYY-MM'` month (the `?mes=` URL parameter); `null` when it is not one. */
export function parseYearMonth(text: string | null | undefined): YearMonth | null {
  const match = /^(\d{4})-(\d{2})$/.exec(text ?? '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= 1 && month >= 1 && month <= 12 ? { year, month } : null;
}

/** Writes a month as `'YYYY-MM'`. */
export function toYearMonth({ year, month }: YearMonth): string {
  return `${pad(year, 4)}-${pad(month, 2)}`;
}
