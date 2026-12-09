import { Injectable, inject } from '@angular/core';
import { IngredientUsage } from '../../ingredients/domain/ingredient-usage';
import { DishRepository } from '../domain/dish.repository';
import { byDishName } from './dish-catalog';

/** Tells the ingredient catalog which dishes use an ingredient, reading the stored dishes. */
@Injectable()
export class DishIngredientUsage extends IngredientUsage {
  private readonly repository = inject(DishRepository);

  async dishesUsing(ingredientId: string): Promise<string[]> {
    const dishes = await this.repository.list();
    return dishes
      .filter((dish) => dish.ingredients.some((line) => line.ingredientId === ingredientId))
      .sort(byDishName)
      .map((dish) => dish.name);
  }
}
