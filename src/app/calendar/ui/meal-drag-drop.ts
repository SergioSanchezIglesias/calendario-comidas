import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterRenderEffect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { DragRef, DropListRef, createDragRef, createDropListRef } from '@angular/cdk/drag-drop';
import { MealDropSource, MonthGrid } from './month-grid';

const DAY = '[data-testid="calendar-day"]';
const PLANNED_MEAL = '[data-testid="planned-meal"]';
const DISH_CHIP = '[data-testid="dish-chip"]';
const DRAGGABLE = 'chip--draggable';
const DROP_TARGET = 'month-grid__day--drop-target';

/**
 * Drag and drop for a `MonthGrid`, with the Angular CDK: the days become drop targets, and the
 * planned meals and the dish chips of `appMealDragDrop` (the side panel) become draggable.
 * Drops on a day are reported through the grid's `mealDropped`.
 *
 * It lives outside the grid so the grid stays presentational and printable. The CDK is driven
 * through its programmatic API on the rendered elements, which are found by their test ids and
 * `data-date` / `data-meal-id` / `data-dish-id` attributes, and wired again after every render
 * that changes them.
 */
@Directive({ selector: 'app-month-grid[appMealDragDrop]' })
export class MealDragDrop {
  private readonly grid = inject(MonthGrid);
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** Element containing the dish chips that can be dragged onto the days. Not a drop target. */
  readonly dishSource = input<HTMLElement | undefined>(undefined, { alias: 'appMealDragDrop' });
  /** Any value that changes when the dish chips of the source are rendered again. */
  readonly dishSourceContent = input<unknown>();

  private lists: DropListRef<string | null>[] = [];
  private drags: DragRef<MealDropSource>[] = [];
  private days: { element: HTMLElement; list: DropListRef<string | null> }[] = [];

  constructor() {
    afterRenderEffect(() => {
      // Everything that decides which days and chips exist.
      this.grid.weeks();
      this.grid.mealsByDate();
      this.grid.dishes();
      this.dishSource();
      this.dishSourceContent();
      untracked(() => this.wire());
    });
    inject(DestroyRef).onDestroy(() => this.unwire());
  }

  private wire(): void {
    this.unwire();

    for (const element of this.host.querySelectorAll<HTMLElement>(DAY)) {
      const list = this.dropList(element, element.dataset['date'] ?? null);
      // The gap of the dragged chip goes with the other chips of the day.
      const meals = element.querySelector<HTMLElement>('ul');
      if (meals) list.withElementContainer(meals);
      list.dropped.subscribe(({ item, container, previousContainer, isPointerOverContainer }) => {
        this.markDropTarget(null);
        const date = container.data;
        // Released outside any day, the CDK still "drops" on the last day the chip entered.
        if (date === null || container === previousContainer || !isPointerOverContainer) return;
        this.grid.mealDropped.emit({ source: item.data as MealDropSource, date });
      });
      this.days.push({ element, list });
      this.drag(element, PLANNED_MEAL, list, (chip) => {
        const mealId = chip.dataset['mealId'];
        return mealId ? { kind: 'meal', mealId } : null;
      });
    }

    const source = this.dishSource();
    if (source) {
      const list = this.dropList(source, null);
      // Nothing can be dropped on the panel.
      list.enterPredicate = () => false;
      list.dropped.subscribe(() => this.markDropTarget(null));
      this.drag(source, DISH_CHIP, list, (chip) => {
        const dishId = chip.dataset['dishId'];
        return dishId ? { kind: 'dish', dishId } : null;
      });
    }

    for (const list of this.lists) list.connectedTo(this.days.map((day) => day.list));
  }

  private dropList(element: HTMLElement, data: string | null): DropListRef<string | null> {
    const list = createDropListRef<string | null>(this.injector, element);
    list.data = data;
    // Chips are appended to a day; their order inside the day is not chosen by dragging.
    list.sortingDisabled = true;
    this.lists.push(list);
    return list;
  }

  /** Makes the chips of a container draggable items of its drop list. */
  private drag(
    container: HTMLElement,
    selector: string,
    list: DropListRef<string | null>,
    sourceOf: (chip: HTMLElement) => MealDropSource | null,
  ): void {
    const items: DragRef<MealDropSource>[] = [];
    for (const chip of container.querySelectorAll<HTMLElement>(selector)) {
      const source = sourceOf(chip);
      if (!source) continue;
      const drag = createDragRef<MealDropSource>(this.injector, chip);
      drag.data = source;
      drag._withDropContainer(list);
      drag.moved.subscribe(({ pointerPosition }) => this.markDropTarget(pointerPosition));
      chip.classList.add(DRAGGABLE);
      items.push(drag);
    }
    list.withItems(items);
    this.drags.push(...items);
  }

  /** Highlights the day under the pointer, and only that one. */
  private markDropTarget(pointer: { x: number; y: number } | null): void {
    for (const { element } of this.days) {
      const rect = pointer && element.getBoundingClientRect();
      const over =
        !!rect &&
        pointer.x >= rect.left &&
        pointer.x <= rect.right &&
        pointer.y >= rect.top &&
        pointer.y <= rect.bottom;
      element.classList.toggle(DROP_TARGET, over);
    }
  }

  private unwire(): void {
    this.markDropTarget(null);
    for (const drag of this.drags) {
      drag.getRootElement().classList.remove(DRAGGABLE);
      drag.dispose();
    }
    for (const list of this.lists) list.dispose();
    this.drags = [];
    this.lists = [];
    this.days = [];
  }
}
