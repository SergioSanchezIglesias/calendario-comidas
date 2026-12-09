import { isLocalDate, localDate, localDateOf, parseYearMonth, toYearMonth } from './local-date';

describe('local dates', () => {
  it('builds a zero-padded date from its numbers', () => {
    expect(localDate(2026, 12, 9)).toBe('2026-12-09');
    expect(localDate(2027, 1, 31)).toBe('2027-01-31');
  });

  it('reads the local day of a Date, never the UTC one', () => {
    // Late in the evening and right after midnight the UTC day differs in most time zones.
    expect(localDateOf(new Date(2026, 11, 9, 23, 59, 59))).toBe('2026-12-09');
    expect(localDateOf(new Date(2026, 11, 9, 0, 0, 1))).toBe('2026-12-09');
    expect(localDateOf(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01');
  });

  it('accepts only real calendar dates', () => {
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2027-02-29')).toBe(false);
    expect(isLocalDate('2026-13-01')).toBe(false);
    expect(isLocalDate('2026-12-00')).toBe(false);
    expect(isLocalDate('2026-12-9')).toBe(false);
    expect(isLocalDate('hoy')).toBe(false);
  });

  it('reads and writes the month of the URL', () => {
    expect(parseYearMonth('2026-12')).toEqual({ year: 2026, month: 12 });
    expect(parseYearMonth('2027-01')).toEqual({ year: 2027, month: 1 });
    expect(toYearMonth({ year: 2027, month: 1 })).toBe('2027-01');
  });

  it('rejects anything that is not a YYYY-MM month', () => {
    for (const value of [
      null,
      '',
      '2026',
      '2026-13',
      '2026-00',
      '2026-1',
      '26-12',
      '2026-12-09',
      'abc',
      '0000-05',
    ]) {
      expect(parseYearMonth(value)).toBeNull();
    }
  });
});
