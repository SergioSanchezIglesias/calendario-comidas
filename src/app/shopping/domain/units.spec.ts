import { displayAmount, toThousandths } from './units';

describe('toThousandths', () => {
  it('converts a quantity to integer thousandths of the base unit', () => {
    expect(toThousandths(200, 'g')).toBe(200_000);
    expect(toThousandths(1, 'kg')).toBe(1_000_000);
    expect(toThousandths(500, 'ml')).toBe(500_000);
    expect(toThousandths(1, 'l')).toBe(1_000_000);
    expect(toThousandths(0.5, 'ud')).toBe(500);
    expect(toThousandths(0.001, 'g')).toBe(1);
  });

  it('is exact for quantities that drift in floating point', () => {
    expect(toThousandths(0.1, 'kg') + toThousandths(0.2, 'kg')).toBe(toThousandths(0.3, 'kg'));
    expect(toThousandths(1.005, 'kg')).toBe(1_005_000);
  });
});

describe('displayAmount', () => {
  const sum = (...thousandths: number[]) => thousandths.reduce((total, value) => total + value, 0);

  it('shows mass in kg from 1000 g on, in g below', () => {
    expect(displayAmount(sum(toThousandths(1, 'kg'), toThousandths(200, 'g')), 'mass')).toEqual({
      quantity: 1.2,
      unit: 'kg',
    });
    expect(displayAmount(toThousandths(999, 'g'), 'mass')).toEqual({ quantity: 999, unit: 'g' });
    expect(displayAmount(toThousandths(999.999, 'g'), 'mass')).toEqual({
      quantity: 999.999,
      unit: 'g',
    });
    expect(displayAmount(sum(toThousandths(600, 'g'), toThousandths(400, 'g')), 'mass')).toEqual({
      quantity: 1,
      unit: 'kg',
    });
  });

  it('shows volume in l from 1000 ml on, in ml below', () => {
    expect(displayAmount(sum(toThousandths(500, 'ml'), toThousandths(1, 'l')), 'volume')).toEqual({
      quantity: 1.5,
      unit: 'l',
    });
    expect(displayAmount(toThousandths(999, 'ml'), 'volume')).toEqual({
      quantity: 999,
      unit: 'ml',
    });
    expect(displayAmount(toThousandths(1000, 'ml'), 'volume')).toEqual({ quantity: 1, unit: 'l' });
  });

  it('always shows units as units', () => {
    expect(displayAmount(sum(toThousandths(0.5, 'ud'), toThousandths(1.5, 'ud')), 'unit')).toEqual({
      quantity: 2,
      unit: 'ud',
    });
    expect(displayAmount(toThousandths(2500, 'ud'), 'unit')).toEqual({
      quantity: 2500,
      unit: 'ud',
    });
  });

  it('keeps at most 3 decimals in the larger unit, rounding to the gram', () => {
    expect(displayAmount(toThousandths(1234.567, 'g'), 'mass')).toEqual({
      quantity: 1.235,
      unit: 'kg',
    });
  });
});
