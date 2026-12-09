/**
 * Port answering who uses an ingredient. Implemented by the features that reference ingredients
 * (dishes), so this feature never depends on them.
 */
export abstract class IngredientUsage {
  /** Names of the dishes that use the ingredient, sorted like the dish list. Empty when unused. */
  abstract dishesUsing(ingredientId: string): Promise<string[]>;
}
