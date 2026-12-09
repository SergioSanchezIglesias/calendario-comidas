/** A line of the copied list: the ingredient and the amount to buy, already formatted. */
export interface ShoppingTextEntry {
  readonly name: string;
  readonly amount: string;
}

/**
 * The shopping list as plain text: "Lista de la compra — {range title}" and one
 * "- {ingrediente}: {cantidad} {unidad}" line per entry, in the given order.
 */
export function shoppingListText(title: string, entries: readonly ShoppingTextEntry[]): string {
  return [
    `Lista de la compra — ${title}`,
    ...entries.map(({ name, amount }) => `- ${name}: ${amount}`),
  ].join('\n');
}
