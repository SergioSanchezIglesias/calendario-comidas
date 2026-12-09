export const QUANTITY_MAX = 100000;
export const QUANTITY_MAX_DECIMALS = 3;

export type QuantityProblem = 'required' | 'invalid';

/** Digits with an optional decimal part of 1 to 3 digits, after a comma or a dot. */
const QUANTITY_TEXT = /^\d+(?:[.,]\d{1,3})?$/;

/** The quantity typed by the user, or `null` when the text is not a valid quantity. */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  if (!QUANTITY_TEXT.test(trimmed)) return null;
  const quantity = Number(trimmed.replace(',', '.'));
  return isValidQuantity(quantity) ? quantity : null;
}

/** Returns what is wrong with the typed quantity, or `null` when it is valid. */
export function validateQuantity(text: string): QuantityProblem | null {
  if (text.trim().length === 0) return 'required';
  return parseQuantity(text) === null ? 'invalid' : null;
}

/** Greater than 0, at most 100000 and with at most 3 decimals. */
export function isValidQuantity(quantity: number): boolean {
  return (
    Number.isFinite(quantity) &&
    quantity > 0 &&
    quantity <= QUANTITY_MAX &&
    Number(quantity.toFixed(QUANTITY_MAX_DECIMALS)) === quantity
  );
}

const DISPLAY_FORMAT = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: QUANTITY_MAX_DECIMALS,
});

/** The quantity as shown to the user: "0,5", "12.500". */
export function formatQuantity(quantity: number): string {
  return DISPLAY_FORMAT.format(quantity);
}

/**
 * The quantity as editable text: decimal comma and no thousands separator, because a dot typed by
 * the user is a decimal separator ("12.500" would be read back as 12,5).
 */
export function quantityToInput(quantity: number): string {
  return String(quantity).replace('.', ',');
}
