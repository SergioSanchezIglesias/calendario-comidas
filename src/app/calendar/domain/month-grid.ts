import { YearMonth, daysInMonth, localDate } from './local-date';

export { daysInMonth } from './local-date';

/** A day of the month as a local date, or `null` for a blank before day 1 or after the last day. */
export type MonthCell = string | null;
/** Seven cells, Monday first. */
export type MonthWeek = readonly MonthCell[];

/**
 * The weeks of a month, Monday first. Only the days of the month are present (28 to 31); the
 * cells of the first and last week that belong to other months are `null`.
 * @param month 1 (January) to 12 (December)
 */
export function monthGrid(year: number, month: number): MonthWeek[] {
  // getDay() is 0 for Sunday; shifted so Monday is 0. A local midnight is always in its own day.
  const leadingBlanks = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const cells: MonthCell[] = Array.from({ length: leadingBlanks }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day++) cells.push(localDate(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: MonthWeek[] = [];
  for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7));
  return weeks;
}

const MONTH_NAME = new Intl.DateTimeFormat('es-ES', { month: 'long' });

/** The Spanish name of the month in lower case, as used inside a sentence: "diciembre". */
export function monthName(month: number): string {
  return MONTH_NAME.format(new Date(2001, month - 1, 1));
}

/** The title of a month: Spanish name with a capital first letter and the year, "Diciembre 2026". */
export function monthLabel(year: number, month: number): string {
  const name = monthName(month);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function previousMonth({ year, month }: YearMonth): YearMonth {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function nextMonth({ year, month }: YearMonth): YearMonth {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}
