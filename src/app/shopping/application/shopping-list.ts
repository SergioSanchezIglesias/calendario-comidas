import { Injectable, computed, inject, signal } from '@angular/core';
import { PlannedMealRepository } from '../../calendar/domain/planned-meal.repository';
import { Unit, unitsFor } from '../../dishes/domain/dish';
import { DishRepository } from '../../dishes/domain/dish.repository';
import {
  QuantityProblem,
  parseQuantity,
  quantityToInput,
  validateQuantity,
} from '../../dishes/domain/quantity';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { ShoppingLine, ShoppingSource, aggregateShoppingList } from '../domain/aggregate';
import { DateRange, isSameRange } from '../domain/date-range';
import { Amount, displayAmount } from '../domain/units';

/** What the user changed in a line. `null` means "as computed". */
interface LineState {
  readonly checked: boolean;
  readonly text: string | null;
  readonly unit: Unit | null;
}

const UNTOUCHED: LineState = { checked: true, text: null, unit: null };

type RangeState = ReadonlyMap<string, LineState>;

/** A line of the shopping list as the page shows it: the computed total and the user's choices. */
export interface ShoppingItem {
  readonly ingredientId: string;
  readonly name: string;
  readonly sources: readonly ShoppingSource[];
  /** The computed total, in its display unit. */
  readonly total: Amount;
  /** Checked = missing at home = goes to the list. */
  readonly checked: boolean;
  /** Text of the quantity to buy, as typed. */
  readonly text: string;
  readonly unit: Unit;
  /** Units the quantity to buy can use. */
  readonly units: readonly Unit[];
  /** Whether the quantity or the unit to buy differ from the computed total. */
  readonly edited: boolean;
  /** What is wrong with an edited quantity; `null` when it is valid or not edited. */
  readonly problem: QuantityProblem | null;
  /** The amount to buy: the edited one when edited, `null` while the edit is not valid. */
  readonly buy: Amount | null;
}

const keyOf = ({ from, to }: DateRange): string => `${from}/${to}`;

/**
 * The shopping list of a date range: reads the planned meals, the dishes and the ingredients
 * through their ports and keeps, in memory and per range, what the user unchecked and edited.
 * One instance for the whole app, so the marks survive leaving the page; nothing is stored.
 * Repository failures never reject: they are exposed through `error`.
 */
@Injectable({ providedIn: 'root' })
export class ShoppingList {
  private readonly meals = inject(PlannedMealRepository);
  private readonly dishes = inject(DishRepository);
  private readonly ingredients = inject(IngredientRepository);

  /** The range being shown; `null` before the first `show`. */
  readonly range = signal<DateRange | null>(null);
  /** False while the lines of the current range were never read. */
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  private readonly lines = signal<readonly ShoppingLine[]>([]);
  private readonly states = signal<ReadonlyMap<string, RangeState>>(new Map());
  /** Identifies the latest `show`, so a slower earlier read cannot overwrite it. */
  private latestShow = 0;

  readonly items = computed<ShoppingItem[]>(() => {
    const range = this.range();
    const state = (range && this.states().get(keyOf(range))) || new Map<string, LineState>();
    return this.lines().map((line) => toItem(line, state.get(line.ingredientId) ?? UNTOUCHED));
  });

  readonly checkedCount = computed(() => this.items().filter((item) => item.checked).length);

  /** Something is checked and no edited quantity is invalid. */
  readonly canCopy = computed(
    () => this.checkedCount() > 0 && this.items().every((item) => item.problem === null),
  );

  /** Shows the list of the range, computing it again from what is planned now. */
  async show(range: DateRange): Promise<void> {
    const current = this.range();
    if (!current || !isSameRange(current, range)) {
      this.range.set(range);
      this.lines.set([]);
      this.loaded.set(false);
    }

    const show = ++this.latestShow;
    try {
      const [meals, dishes, ingredients] = await Promise.all([
        this.meals.listBetween(range.from, range.to),
        this.dishes.list(),
        this.ingredients.list(),
      ]);
      if (show !== this.latestShow) return;
      this.lines.set(aggregateShoppingList(meals, dishes, ingredients));
      this.loaded.set(true);
      this.error.set(null);
    } catch (cause) {
      if (show !== this.latestShow) return;
      const detail = cause instanceof Error ? cause.message : String(cause);
      this.error.set(`No se pudo cargar la lista de la compra: ${detail}`);
    }
  }

  setChecked(ingredientId: string, checked: boolean): void {
    this.change([ingredientId], (state) => ({ ...state, checked }));
  }

  /** Checks or unchecks every line of the list. */
  setAllChecked(checked: boolean): void {
    this.change(
      this.lines().map((line) => line.ingredientId),
      (state) => ({ ...state, checked }),
    );
  }

  setQuantity(ingredientId: string, text: string): void {
    this.change([ingredientId], (state) => ({ ...state, text }));
  }

  setUnit(ingredientId: string, unit: Unit): void {
    this.change([ingredientId], (state) => ({ ...state, unit }));
  }

  /** Restores the computed total as the quantity to buy. */
  reset(ingredientId: string): void {
    this.change([ingredientId], (state) => ({ ...state, text: null, unit: null }));
  }

  private change(ingredientIds: readonly string[], update: (state: LineState) => LineState): void {
    const range = this.range();
    if (!range) return;
    const key = keyOf(range);
    this.states.update((states) => {
      const state = new Map(states.get(key));
      for (const id of ingredientIds) state.set(id, update(state.get(id) ?? UNTOUCHED));
      return new Map(states).set(key, state);
    });
  }
}

function toItem(line: ShoppingLine, state: LineState): ShoppingItem {
  const total = displayAmount(line.thousandths, line.unitType);
  const totalText = quantityToInput(total.quantity);
  const text = state.text ?? totalText;
  const unit = state.unit ?? total.unit;
  const edited = text !== totalText || unit !== total.unit;
  const problem = edited ? validateQuantity(text) : null;

  return {
    ingredientId: line.ingredientId,
    name: line.name,
    sources: line.sources,
    total,
    checked: state.checked,
    text,
    unit,
    units: unitsFor(line.unitType),
    edited,
    problem,
    buy: !edited ? total : problem ? null : { quantity: parseQuantity(text)!, unit },
  };
}
