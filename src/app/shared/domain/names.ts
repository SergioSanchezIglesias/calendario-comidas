/** Name rules shared by every catalog (ingredients, dishes). */

/** The name as it is stored: trimmed, with inner whitespace collapsed to one space. */
export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Comparison key for uniqueness: normalized, lower-cased and without accents. */
export function nameKey(raw: string): string {
  return normalizeName(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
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
