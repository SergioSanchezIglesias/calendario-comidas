import { Ingredient } from '../domain/ingredient';
import { IngredientRepository } from '../domain/ingredient.repository';

/** Test double for `IngredientRepository`. Set `failure` to make every call reject. */
export class InMemoryIngredientRepository extends IngredientRepository {
  failure: Error | null = null;
  private items: Ingredient[];

  constructor(items: readonly Ingredient[] = []) {
    super();
    this.items = [...items];
  }

  /** Current stored ingredients, in insertion order. */
  stored(): readonly Ingredient[] {
    return [...this.items];
  }

  async list(): Promise<Ingredient[]> {
    this.failIfRequested();
    return [...this.items];
  }

  async create(ingredient: Ingredient): Promise<void> {
    this.failIfRequested();
    this.items.push(ingredient);
  }

  async update(ingredient: Ingredient): Promise<void> {
    this.failIfRequested();
    this.items = this.items.map((item) => (item.id === ingredient.id ? ingredient : item));
  }

  async delete(id: string): Promise<void> {
    this.failIfRequested();
    this.items = this.items.filter((item) => item.id !== id);
  }

  private failIfRequested(): void {
    if (this.failure) throw this.failure;
  }
}
