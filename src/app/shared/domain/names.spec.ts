import { isSameName, nameKey, normalizeName, validateName } from './names';

describe('shared name rules', () => {
  it('trims the name and collapses inner whitespace, keeping it as typed', () => {
    expect(normalizeName('  Arroz   con \t leche ')).toBe('Arroz con leche');
    expect(normalizeName(' PAELLA ')).toBe('PAELLA');
  });

  it('builds a comparison key that ignores case, accents and extra whitespace', () => {
    expect(nameKey('Azúcar')).toBe('azucar');
    expect(nameKey(' AZÚCAR ')).toBe('azucar');
    expect(nameKey('Aceite   de  Oliva')).toBe('aceite de oliva');
    expect(nameKey('Pingüino')).toBe('pinguino');
  });

  it('compares names by their key', () => {
    expect(isSameName('Azúcar', ' AZUCAR ')).toBe(true);
    expect(isSameName('Azúcar', 'Sal')).toBe(false);
  });

  it('requires a name no longer than the given maximum, measured after normalizing', () => {
    expect(validateName('', 5)).toBe('required');
    expect(validateName('  \t ', 5)).toBe('required');
    expect(validateName('abcde', 5)).toBeNull();
    expect(validateName('  ab   de  ', 5)).toBeNull();
    expect(validateName('abcdef', 5)).toBe('too-long');
  });
});
