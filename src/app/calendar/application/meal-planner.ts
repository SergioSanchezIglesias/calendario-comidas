import { Injectable, computed, inject, signal } from '@angular/core';
import { daysInMonth, localDate, yearMonthOf } from '../domain/local-date';
import { monthGrid, monthLabel, nextMonth, previousMonth } from '../domain/month-grid';
import { PlannedMeal, byPosition, hasDish, nextPosition } from '../domain/planned-meal';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { TODAY } from './today';

/**
 * The meal plan of the visible month.
 *
 * Repository failures never reject: they are exposed through `error` and the operation resolves
 * to `false`. Operations that change nothing by rule (a dish already on that day) resolve to `true`.
 */
@Injectable()
export class MealPlanner {
  private readonly repository = inject(PlannedMealRepository);
  private readonly clock = inject(TODAY);
  /** Meals of the visible month. */
  private readonly stored = signal<readonly PlannedMeal[]>([]);
  /** Identifies the last `load`, so a slower earlier one cannot overwrite it. */
  private lastLoad = 0;

  /** Today's local date, read from the clock when the planner starts and on `goToToday()`. */
  readonly today = signal(this.clock());
  readonly year = signal(yearMonthOf(this.today()).year);
  /** 1 (January) to 12 (December). */
  readonly month = signal(yearMonthOf(this.today()).month);

  /** Weeks of the visible month, Monday first, with `null` for the blanks. */
  readonly weeks = computed(() => monthGrid(this.year(), this.month()));
  /** "Diciembre 2026". */
  readonly label = computed(() => monthLabel(this.year(), this.month()));

  /** Meals of each day of the visible month that has any, in position order. */
  readonly mealsByDate = computed<ReadonlyMap<string, readonly PlannedMeal[]>>(() => {
    const byDate = new Map<string, PlannedMeal[]>();
    for (const meal of this.stored()) {
      const day = byDate.get(meal.date);
      if (day) day.push(meal);
      else byDate.set(meal.date, [meal]);
    }
    for (const day of byDate.values()) day.sort(byPosition);
    return byDate;
  });

  /** Message of the last repository failure, or `null` after a successful operation. */
  readonly error = signal<string | null>(null);

  /** Shows the month and reads its meals. On failure the month is shown empty. */
  async load(year: number, month: number): Promise<boolean> {
    const load = ++this.lastLoad;
    if (year !== this.year() || month !== this.month()) this.stored.set([]);
    this.year.set(year);
    this.month.set(month);
    return this.attempt('No se pudo cargar el calendario', async () => {
      const meals = await this.repository.listBetween(
        localDate(year, month, 1),
        localDate(year, month, daysInMonth(year, month)),
      );
      if (load === this.lastLoad) this.stored.set(meals);
    });
  }

  previousMonth(): Promise<boolean> {
    const { year, month } = previousMonth({ year: this.year(), month: this.month() });
    return this.load(year, month);
  }

  nextMonth(): Promise<boolean> {
    const { year, month } = nextMonth({ year: this.year(), month: this.month() });
    return this.load(year, month);
  }

  goToToday(): Promise<boolean> {
    this.today.set(this.clock());
    const { year, month } = yearMonthOf(this.today());
    return this.load(year, month);
  }

  /** Adds the dish at the end of the day. Does nothing when the dish is already on that day. */
  async plan(dishId: string, date: string): Promise<boolean> {
    const mealsOfDay = this.mealsOn(date);
    if (hasDish(mealsOfDay, dishId)) return true;

    const meal: PlannedMeal = {
      id: crypto.randomUUID(),
      date,
      dishId,
      position: nextPosition(mealsOfDay),
    };
    return this.attempt('No se pudo planificar el plato', async () => {
      await this.repository.add(meal);
      this.stored.update((meals) => [...meals, meal]);
    });
  }

  /**
   * Moves a meal to the end of another day. Does nothing when it is dropped on its own day or
   * when the target day already has its dish.
   */
  async move(mealId: string, date: string): Promise<boolean> {
    const meal = this.stored().find((item) => item.id === mealId);
    if (!meal || meal.date === date) return true;
    const mealsOfDay = this.mealsOn(date);
    if (hasDish(mealsOfDay, meal.dishId)) return true;

    const moved: PlannedMeal = { ...meal, date, position: nextPosition(mealsOfDay) };
    return this.attempt('No se pudo mover el plato', async () => {
      await this.repository.move(moved.id, moved.date, moved.position);
      this.stored.update((meals) => meals.map((item) => (item.id === mealId ? moved : item)));
    });
  }

  async unplan(mealId: string): Promise<boolean> {
    return this.attempt('No se pudo quitar el plato', async () => {
      await this.repository.remove(mealId);
      this.stored.update((meals) => meals.filter((item) => item.id !== mealId));
    });
  }

  private mealsOn(date: string): readonly PlannedMeal[] {
    return this.mealsByDate().get(date) ?? [];
  }

  private async attempt(failureMessage: string, operation: () => Promise<void>): Promise<boolean> {
    try {
      await operation();
      this.error.set(null);
      return true;
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      this.error.set(`${failureMessage}: ${detail}`);
      return false;
    }
  }
}
