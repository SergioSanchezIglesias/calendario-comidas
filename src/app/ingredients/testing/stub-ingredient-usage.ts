import { IngredientUsage } from '../domain/ingredient-usage';

/** Test double for `IngredientUsage`. Set `failure` to make every call reject. */
export class StubIngredientUsage extends IngredientUsage {
  failure: Error | null = null;

  /** @param dishNamesByIngredientId dishes using each ingredient; ingredients not listed are unused. */
  constructor(private readonly dishNamesByIngredientId: Record<string, readonly string[]> = {}) {
    super();
  }

  async dishesUsing(ingredientId: string): Promise<string[]> {
    if (this.failure) throw this.failure;
    return [...(this.dishNamesByIngredientId[ingredientId] ?? [])];
  }
}
