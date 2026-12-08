import { STORAGE_NAMESPACE } from '../../../shared/persistence/browser/browser-persistence';
import { Ingredient } from '../../domain/ingredient';
import { IngredientRepository } from '../../domain/ingredient.repository';

/** localStorage key holding the ingredients as a JSON array. */
export const INGREDIENTS_STORAGE_KEY = `${STORAGE_NAMESPACE}ingredients`;

/** localStorage implementation, used when the app runs in a regular browser. */
export class BrowserIngredientRepository extends IngredientRepository {
  constructor(private readonly storage: Storage = globalThis.localStorage) {
    super();
  }

  async list(): Promise<Ingredient[]> {
    return this.read();
  }

  async create(ingredient: Ingredient): Promise<void> {
    this.write([...this.read(), ingredient]);
  }

  async update(ingredient: Ingredient): Promise<void> {
    this.write(this.read().map((item) => (item.id === ingredient.id ? ingredient : item)));
  }

  async delete(id: string): Promise<void> {
    this.write(this.read().filter((item) => item.id !== id));
  }

  private read(): Ingredient[] {
    const json = this.storage.getItem(INGREDIENTS_STORAGE_KEY);
    return json === null ? [] : (JSON.parse(json) as Ingredient[]);
  }

  private write(ingredients: readonly Ingredient[]): void {
    const records = ingredients.map(({ id, name, unitType }) => ({ id, name, unitType }));
    this.storage.setItem(INGREDIENTS_STORAGE_KEY, JSON.stringify(records));
  }
}
