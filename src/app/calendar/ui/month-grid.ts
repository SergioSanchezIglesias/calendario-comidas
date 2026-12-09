import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { chipColor } from '../domain/chip-color';
import { dateParts } from '../domain/local-date';
import { MonthWeek, monthName } from '../domain/month-grid';
import { PlannedMeal } from '../domain/planned-meal';

/** What the grid needs to know about a dish to draw its chip. */
export interface MonthGridDish {
  readonly name: string;
}

/** What was dropped on a day: a dish to plan, or a planned meal to move. */
export type MealDropSource =
  | { readonly kind: 'dish'; readonly dishId: string }
  | { readonly kind: 'meal'; readonly mealId: string };

export interface MealDrop {
  readonly source: MealDropSource;
  /** Local date of the day it was dropped on. */
  readonly date: string;
}

interface MealView {
  readonly id: string;
  readonly name: string;
  /** Chip color pair, 1 to 8. */
  readonly color: number;
  readonly removeLabel: string;
}

interface DayView {
  readonly date: string;
  readonly day: number;
  readonly weekend: boolean;
  readonly today: boolean;
  readonly meals: readonly MealView[];
}

/**
 * A month of planned meals, purely presentational: everything comes in through inputs, and it
 * has no service, routing or drag-and-drop dependency, so it can also be printed (F5).
 *
 * Drag and drop is optional wiring added from outside (see `MealDragDrop`), which reports the
 * drops through `mealDropped`. Without it the grid renders the same and only `mealRemoved` fires.
 */
@Component({
  selector: 'app-month-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
})
export class MonthGrid {
  /** Weeks of the month, Monday first; `null` cells are the blanks around the month. */
  readonly weeks = input.required<readonly MonthWeek[]>();
  /** Meals of each day, in the order they are shown. Days without meals may be missing. */
  readonly mealsByDate = input.required<ReadonlyMap<string, readonly PlannedMeal[]>>();
  /** Dishes by id. Meals whose dish is not here are not drawn. */
  readonly dishes = input.required<ReadonlyMap<string, MonthGridDish>>();
  /** Local date to highlight as today, if it is in the month. */
  readonly today = input<string | null>(null);

  /** A dish or a planned meal was dropped on a day. Emitted by the drag-and-drop wiring. */
  readonly mealDropped = output<MealDrop>();
  /** The remove button of a planned meal was pressed; carries the meal id. */
  readonly mealRemoved = output<string>();

  protected readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  protected readonly rows = computed(() => {
    const mealsByDate = this.mealsByDate();
    const dishes = this.dishes();
    const today = this.today();
    return this.weeks().map((week) =>
      week.map((date, column): DayView | null => {
        if (date === null) return null;
        const { month, day } = dateParts(date);
        const meals = (mealsByDate.get(date) ?? []).flatMap((meal): MealView[] => {
          const dish = dishes.get(meal.dishId);
          if (!dish) return [];
          return [
            {
              id: meal.id,
              name: dish.name,
              color: chipColor(meal.dishId),
              removeLabel: `Quitar ${dish.name} del ${day} de ${monthName(month)}`,
            },
          ];
        });
        return { date, day, weekend: column >= 5, today: date === today, meals };
      }),
    );
  });
}
