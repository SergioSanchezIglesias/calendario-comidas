import {
  daysInMonth,
  monthGrid,
  monthLabel,
  monthName,
  nextMonth,
  previousMonth,
} from './month-grid';

const days = (year: number, month: number): string[] =>
  monthGrid(year, month)
    .flat()
    .filter((cell): cell is string => cell !== null);
const leadingBlanks = (year: number, month: number): number =>
  monthGrid(year, month)[0].findIndex((cell) => cell !== null);

describe('monthGrid', () => {
  it('lays out December 2026: starts on Tuesday, with 1 leading blank and 31 days', () => {
    const weeks = monthGrid(2026, 12);

    expect(weeks[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ]);
    expect(days(2026, 12)).toHaveLength(31);
  });

  it('has only weeks of 7 cells, with the days of the month in order', () => {
    for (const [year, month] of [
      [2026, 12],
      [2027, 2],
      [2028, 2],
      [2026, 11],
    ]) {
      const weeks = monthGrid(year, month);
      expect(weeks.every((week) => week.length === 7)).toBe(true);
      const prefix = `${year}-${String(month).padStart(2, '0')}-`;
      expect(days(year, month)).toEqual(
        Array.from(
          { length: daysInMonth(year, month) },
          (_, index) => prefix + String(index + 1).padStart(2, '0'),
        ),
      );
    }
  });

  it('gives February 28 days in 2027 and 29 in the leap year 2028', () => {
    expect(days(2027, 2)).toHaveLength(28);
    expect(days(2027, 2).at(-1)).toBe('2027-02-28');
    expect(days(2028, 2)).toHaveLength(29);
    expect(days(2028, 2).at(-1)).toBe('2028-02-29');
  });

  it('follows the Gregorian leap rule for centuries', () => {
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
  });

  it('has no leading blank when the month starts on Monday', () => {
    // 1 February 2027 is a Monday, and the month fills exactly 4 weeks.
    expect(leadingBlanks(2027, 2)).toBe(0);
    expect(monthGrid(2027, 2)).toHaveLength(4);
    expect(monthGrid(2027, 2).flat()).not.toContain(null);
  });

  it('has 6 leading blanks when the month starts on Sunday', () => {
    // 1 November 2026 is a Sunday.
    expect(leadingBlanks(2026, 11)).toBe(6);
    expect(monthGrid(2026, 11)[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(monthGrid(2026, 11)).toHaveLength(6);
  });
});

describe('month label', () => {
  it('names the month in Spanish with a capital first letter and the year', () => {
    expect(monthLabel(2026, 12)).toBe('Diciembre 2026');
    expect(monthLabel(2027, 1)).toBe('Enero 2027');
    expect(monthLabel(2028, 2)).toBe('Febrero 2028');
  });

  it('names the month in lower case for sentences', () => {
    expect(monthName(12)).toBe('diciembre');
    expect(monthName(3)).toBe('marzo');
  });
});

describe('month navigation', () => {
  it('moves across the year boundary', () => {
    expect(previousMonth({ year: 2027, month: 1 })).toEqual({ year: 2026, month: 12 });
    expect(nextMonth({ year: 2026, month: 12 })).toEqual({ year: 2027, month: 1 });
    expect(previousMonth({ year: 2026, month: 12 })).toEqual({ year: 2026, month: 11 });
    expect(nextMonth({ year: 2026, month: 11 })).toEqual({ year: 2026, month: 12 });
  });
});
