import { isSameName, nameKey, normalizeName, searchKey, validateName } from './names';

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

  it('keeps "ñ" as a letter of its own in the comparison key', () => {
    expect(nameKey('Año')).toBe('año');
    expect(nameKey('AÑO')).toBe('año');
    expect(nameKey('Ano')).toBe('ano');
    // A decomposed "ñ" (n + U+0303) is the same letter.
    expect(nameKey('An\u0303o')).toBe('año');
  });

  it('compares names by their key', () => {
    expect(isSameName('Azúcar', ' AZUCAR ')).toBe(true);
    expect(isSameName('Azúcar', 'Sal')).toBe(false);
    expect(isSameName('Año', 'Ano')).toBe(false);
    expect(isSameName('Piña', 'PIÑA')).toBe(true);
  });

  it('builds a lenient search key that also folds "ñ" into "n"', () => {
    expect(searchKey('Piña')).toBe('pina');
    expect(searchKey(' PIÑA  Colada ')).toBe('pina colada');
    expect(searchKey('Azúcar')).toBe('azucar');
  });

  it('requires a name no longer than the given maximum, measured after normalizing', () => {
    expect(validateName('', 5)).toBe('required');
    expect(validateName('  \t ', 5)).toBe('required');
    expect(validateName('abcde', 5)).toBeNull();
    expect(validateName('  ab   de  ', 5)).toBeNull();
    expect(validateName('abcdef', 5)).toBe('too-long');
  });
});
