import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DishCatalog } from '../../dishes/application/dish-catalog';
import { searchKey } from '../../shared/domain/names';
import { Printer } from '../../shared/ui/printer';
import { MealPlanner } from '../application/meal-planner';
import { TODAY } from '../application/today';
import { chipColor } from '../domain/chip-color';
import { parseYearMonth, toYearMonth, yearMonthOf } from '../domain/local-date';
import { MealDragDrop } from './meal-drag-drop';
import { MealDrop, MonthGrid } from './month-grid';

/** URL parameter holding the visible month as `YYYY-MM`. */
const MONTH_PARAM = 'mes';

/**
 * The monthly calendar: container of `MonthGrid` and of the side panel of dishes. It owns the
 * services, the month in the URL and what a drop means; the grid only draws.
 */
@Component({
  selector: 'app-calendar-page',
  imports: [MonthGrid, MealDragDrop, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-page.html',
  styleUrl: './calendar-page.scss',
})
export class CalendarPage {
  protected readonly planner = inject(MealPlanner);
  protected readonly dishes = inject(DishCatalog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly today = inject(TODAY);
  private readonly printer = inject(Printer);

  /** False until the dishes were read, so the panel never shows a wrong empty state. */
  protected readonly ready = signal(false);
  /** Text of the panel search. */
  protected readonly search = signal('');
  /** Whether this page already asked the planner for a month. */
  private monthShown = false;

  /** Dishes by id, for the chips of the grid. */
  protected readonly dishesById = computed(
    () => new Map(this.dishes.dishes().map((dish) => [dish.id, dish])),
  );

  /** Dishes of the panel: sorted by name, filtered by the search ignoring case and accents. */
  protected readonly panelDishes = computed(() => {
    const wanted = searchKey(this.search());
    return this.dishes
      .dishes()
      .filter((dish) => searchKey(dish.name).includes(wanted))
      .map((dish) => ({ id: dish.id, name: dish.name, color: chipColor(dish.id) }));
  });

  constructor() {
    void this.dishes.load().then(() => this.ready.set(true));
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => this.showMonthOfUrl(params.get(MONTH_PARAM)));
  }

  protected showPreviousMonth(): void {
    void this.planner.previousMonth();
    this.writeMonthToUrl();
  }

  protected showNextMonth(): void {
    void this.planner.nextMonth();
    this.writeMonthToUrl();
  }

  protected showToday(): void {
    void this.planner.goToToday();
    this.writeMonthToUrl();
  }

  /** Prints the visible month; the print styles leave only its title and the grid. */
  protected print(): void {
    this.printer.print();
  }

  protected onDrop({ source, date }: MealDrop): void {
    if (source.kind === 'dish') void this.planner.plan(source.dishId, date);
    else void this.planner.move(source.mealId, date);
  }

  protected onRemove(mealId: string): void {
    void this.planner.unplan(mealId);
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  /** Shows the month of `?mes=`; the current month when it is missing or not a month. */
  private showMonthOfUrl(param: string | null): void {
    const { year, month } = parseYearMonth(param) ?? yearMonthOf(this.today());
    // The buttons move the planner first and then the URL: nothing to load again.
    if (this.monthShown && year === this.planner.year() && month === this.planner.month()) return;
    this.monthShown = true;
    void this.planner.load(year, month);
  }

  private writeMonthToUrl(): void {
    const month = toYearMonth({ year: this.planner.year(), month: this.planner.month() });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [MONTH_PARAM]: month },
    });
  }
}
