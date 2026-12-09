import {
  QUANTITY_MAX,
  formatQuantity,
  isValidQuantity,
  parseQuantity,
  quantityToInput,
  validateQuantity,
} from './quantity';

describe('quantity rules', () => {
  it('accepts a comma or a dot as decimal separator', () => {
    expect(parseQuantity('0,5')).toBe(0.5);
    expect(parseQuantity('0.5')).toBe(0.5);
    expect(parseQuantity('200')).toBe(200);
    expect(parseQuantity('1,250')).toBe(1.25);
    expect(parseQuantity('1.250')).toBe(1.25);
  });

  it('ignores surrounding spaces', () => {
    expect(parseQuantity('  2,5 ')).toBe(2.5);
    expect(validateQuantity('  2,5 ')).toBeNull();
  });

  it('requires a value', () => {
    expect(validateQuantity('')).toBe('required');
    expect(validateQuantity('   ')).toBe('required');
    expect(parseQuantity('')).toBeNull();
  });

  it('requires a number greater than 0', () => {
    for (const text of ['0', '0,0', '0.000', '-1', '-0,5', 'abc', '1e3', '1.2.3', '1 000', '1,', ',5', '+1']) {
      expect(validateQuantity(text), text).toBe('invalid');
      expect(parseQuantity(text), text).toBeNull();
    }
  });

  it('allows at most 3 decimals', () => {
    expect(validateQuantity('0,001')).toBeNull();
    expect(validateQuantity('12.345')).toBeNull();
    expect(validateQuantity('0,0001')).toBe('invalid');
    expect(validateQuantity('1.2345')).toBe('invalid');
  });

  it('allows at most 100000', () => {
    expect(QUANTITY_MAX).toBe(100000);
    expect(validateQuantity('100000')).toBeNull();
    expect(validateQuantity('100000,000')).toBeNull();
    expect(validateQuantity('100000,001')).toBe('invalid');
    expect(validateQuantity('100001')).toBe('invalid');
  });

  it('applies the same rules to an already parsed number', () => {
    expect(isValidQuantity(0.5)).toBe(true);
    expect(isValidQuantity(0.001)).toBe(true);
    expect(isValidQuantity(100000)).toBe(true);
    expect(isValidQuantity(0)).toBe(false);
    expect(isValidQuantity(-1)).toBe(false);
    expect(isValidQuantity(0.0001)).toBe(false);
    expect(isValidQuantity(1.2345)).toBe(false);
    expect(isValidQuantity(100000.001)).toBe(false);
    expect(isValidQuantity(Number.NaN)).toBe(false);
    expect(isValidQuantity(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('displays quantities in Spanish with up to 3 decimals', () => {
    expect(formatQuantity(0.5)).toBe('0,5');
    expect(formatQuantity(200)).toBe('200');
    expect(formatQuantity(1.25)).toBe('1,25');
    expect(formatQuantity(0.001)).toBe('0,001');
    expect(formatQuantity(1250)).toBe(
      new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 }).format(1250),
    );
    expect(formatQuantity(12500)).toBe('12.500');
  });

  it('writes a quantity as text that parses back to the same number', () => {
    expect(quantityToInput(0.5)).toBe('0,5');
    expect(quantityToInput(12500)).toBe('12500');
    for (const quantity of [0.001, 0.5, 2, 1250, 12500.125, 100000]) {
      expect(parseQuantity(quantityToInput(quantity))).toBe(quantity);
    }
  });
});
