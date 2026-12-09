import { nextWeek, parseRange, isOrdered, rangeTitle, thisMonth, thisWeek } from './date-range';

describe('presets', () => {
  it('"Esta semana" runs from Monday to Sunday', () => {
    // 2026-12-09 is a Wednesday.
    expect(thisWeek('2026-12-09')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(thisWeek('2026-12-07')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(thisWeek('2026-12-13')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });

  it('"Esta semana" crosses the year boundary', () => {
    expect(thisWeek('2026-12-30')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(thisWeek('2027-01-02')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  it('"Semana que viene" is the Monday to Sunday after this week', () => {
    expect(nextWeek('2026-12-09')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(nextWeek('2026-12-23')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(nextWeek('2026-12-30')).toEqual({ from: '2027-01-04', to: '2027-01-10' });
  });

  it('"Este mes" runs from day 1 to the last day of the month', () => {
    expect(thisMonth('2026-12-09')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(thisMonth('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(thisMonth('2027-02-10')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });
});

describe('parseRange', () => {
  const today = '2026-12-09';
  const fallback = { from: '2026-12-07', to: '2026-12-13' };

  it('reads both dates of the URL', () => {
    expect(parseRange('2026-12-01', '2026-12-31', today)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });

  it('keeps a range whose dates are in the wrong order, so the page can say it', () => {
    expect(parseRange('2026-12-20', '2026-12-10', today)).toEqual({
      from: '2026-12-20',
      to: '2026-12-10',
    });
  });

  it('falls back to this week when a value is missing or is not a date', () => {
    expect(parseRange(null, null, today)).toEqual(fallback);
    expect(parseRange('2026-12-01', null, today)).toEqual(fallback);
    expect(parseRange(null, '2026-12-31', today)).toEqual(fallback);
    expect(parseRange('2026-02-30', '2026-12-31', today)).toEqual(fallback);
    expect(parseRange('2026-12-01', 'mañana', today)).toEqual(fallback);
  });
});

describe('isOrdered', () => {
  it('accepts "Desde" before or equal to "Hasta"', () => {
    expect(isOrdered({ from: '2026-12-07', to: '2026-12-13' })).toBe(true);
    expect(isOrdered({ from: '2026-12-07', to: '2026-12-07' })).toBe(true);
    expect(isOrdered({ from: '2026-12-08', to: '2026-12-07' })).toBe(false);
  });
});

describe('rangeTitle', () => {
  it('writes both days in Spanish with a short month', () => {
    expect(rangeTitle({ from: '2026-12-07', to: '2026-12-13' })).toBe(
      'Del 7 dic 2026 al 13 dic 2026',
    );
    expect(rangeTitle({ from: '2026-12-28', to: '2027-01-03' })).toBe(
      'Del 28 dic 2026 al 3 ene 2027',
    );
  });
});
