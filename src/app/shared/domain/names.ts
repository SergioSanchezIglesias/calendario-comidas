/** Name rules shared by every catalog (ingredients, dishes). */

/** The name as it is stored: trimmed, with inner whitespace collapsed to one space. */
export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Comparison key for uniqueness: normalized, lower-cased and without accents. "ñ" is a letter of
 * its own in Spanish, so it is kept: "Año" and "Ano" have different keys.
 */
export function nameKey(raw: string): string {
  return normalizeName(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/n\u0303/g, 'ñ')
    .replace(/\p{M}/gu, '');
}

/**
 * Lenient key for searching, never for uniqueness: like `nameKey`, but "ñ" also folds into "n",
 * so typing "pina" finds "Piña".
 */
export function searchKey(raw: string): string {
  return nameKey(raw).replaceAll('ñ', 'n');
}

export function isSameName(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b);
}

export type NameProblem = 'required' | 'too-long';

/** Returns what is wrong with the name for the given maximum length, or `null` when it is valid. */
export function validateName(raw: string, maxLength: number): NameProblem | null {
  const name = normalizeName(raw);
  if (name.length === 0) return 'required';
  if (name.length > maxLength) return 'too-long';
  return null;
}
