import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IngredientCatalog } from '../../ingredients/application/ingredient-catalog';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { ignoreRepeatedClick } from '../../shared/ui/repeated-click';
import { DishCatalog } from '../application/dish-catalog';
import { Dish, DishIngredient, Unit, defaultUnit, unitBelongsTo, unitsFor } from '../domain/dish';
import { DuplicateDishNameError } from '../domain/dish-errors';
import { DishPlanning } from '../domain/dish-planning';
import { validateDishName } from '../domain/dish-name';
import {
  formatQuantity,
  parseQuantity,
  quantityToInput,
  validateQuantity,
} from '../domain/quantity';
import {
  DISH_NAME_MESSAGES,
  DISH_WITHOUT_INGREDIENTS_MESSAGE,
  QUANTITY_MESSAGES,
  UNIT_LABELS,
} from './dish-texts';

type LineForm = FormGroup<{
  ingredientId: FormControl<string>;
  /** Text as typed; the domain quantity rules turn it into a number. */
  quantity: FormControl<string>;
  unit: FormControl<Unit>;
}>;

type DishForm = FormGroup<{ name: FormControl<string>; lines: FormArray<LineForm> }>;

/** Applies the domain name rules to a form control. */
function dishNameValidator(control: AbstractControl<string>): ValidationErrors | null {
  const problem = validateDishName(control.value);
  return problem ? { [problem]: true } : null;
}

/** Applies the domain quantity rules to a form control. */
function quantityValidator(control: AbstractControl<string>): ValidationErrors | null {
  const problem = validateQuantity(control.value);
  return problem ? { [problem]: true } : null;
}

function lineForm(ingredientId = '', quantity = '', unit: Unit = 'g'): LineForm {
  return new FormGroup({
    ingredientId: new FormControl(ingredientId, { nonNullable: true }),
    quantity: new FormControl(quantity, { nonNullable: true, validators: [quantityValidator] }),
    unit: new FormControl<Unit>(unit, { nonNullable: true }),
  });
}

function byName(a: Ingredient, b: Ingredient): number {
  return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
}

function failureDetail(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** Warning of the delete dialog for a dish planned on `days` calendar days (> 0). */
function plannedWarning(days: number): string {
  const where = days === 1 ? '1 día' : `${days} días`;
  return `Está en ${where} del calendario y se quitará de ellos.`;
}

@Component({
  selector: 'app-dishes-page',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dishes-page.html',
  styleUrl: './dishes-page.scss',
})
export class DishesPage {
  protected readonly dishes = inject(DishCatalog);
  protected readonly ingredients = inject(IngredientCatalog);
  private readonly planning = inject(DishPlanning);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly confirmDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('confirmDialog');

  protected readonly unitLabels = UNIT_LABELS;
  protected readonly withoutIngredientsMessage = DISH_WITHOUT_INGREDIENTS_MESSAGE;
  protected readonly ignoreRepeatedClick = ignoreRepeatedClick;

  /** False until both catalogs were read, so the page never shows a wrong empty state. */
  protected readonly ready = signal(false);
  /** Dish loaded in the form, or `null` while the form creates a new one. */
  protected readonly editing = signal<Dish | null>(null);
  /** Dish waiting for the delete confirmation, if any. */
  protected readonly pendingDelete = signal<Dish | null>(null);
  /** Calendar days the dish waiting for the delete confirmation is planned on. */
  protected readonly plannedDays = signal(0);
  /** Last failure reading or changing the calendar while deleting a dish; cleared on the next attempt. */
  protected readonly planningError = signal<string | null>(null);
  /** True while the dish is being saved; the submit button is disabled meanwhile. */
  protected readonly saving = signal(false);
  /** True after trying to save a dish without lines, until one is added. */
  protected readonly withoutIngredients = signal(false);

  protected readonly form: DishForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [dishNameValidator] }),
    lines: new FormArray<LineForm>([]),
  });
  /** The line being prepared in the "Añadir ingrediente" editor; not part of the dish until added. */
  protected readonly newLine = lineForm();

  protected readonly plannedWarning = computed(() => {
    const days = this.plannedDays();
    return days > 0 ? plannedWarning(days) : null;
  });

  protected readonly formTitle = computed(() => {
    const dish = this.editing();
    return dish ? `Editar «${dish.name}»` : 'Nuevo plato';
  });

  private readonly ingredientsById = computed(
    () => new Map(this.ingredients.ingredients().map((ingredient) => [ingredient.id, ingredient])),
  );

  /** Every dish with the summary of its lines, e.g. "Arroz 200 g · Tomate 2 ud.". */
  protected readonly rows = computed(() =>
    this.dishes.dishes().map((dish) => ({
      dish,
      summary: this.knownLines(dish)
        .map(
          ({ ingredient, line }) =>
            `${ingredient.name} ${formatQuantity(line.quantity)} ${UNIT_LABELS[line.unit]}`,
        )
        .join(' · '),
    })),
  );

  constructor() {
    void this.load();
  }

  /** Catalog ingredients that are not yet in the dish of the form. */
  protected availableIngredients(): Ingredient[] {
    const used = new Set(this.form.controls.lines.controls.map((line) => line.controls.ingredientId.value));
    return this.ingredients.ingredients().filter((ingredient) => !used.has(ingredient.id));
  }

  protected lineName(line: LineForm): string {
    return this.ingredientsById().get(line.controls.ingredientId.value)?.name ?? '';
  }

  /** Units the line can use: those of the unit type of its ingredient. */
  protected lineUnits(line: LineForm): readonly Unit[] {
    const ingredient = this.ingredientsById().get(line.controls.ingredientId.value);
    return ingredient ? unitsFor(ingredient.unitType) : [];
  }

  /** Moves the new line to the default unit of its ingredient when the current one does not fit. */
  protected fitNewLineUnit(): void {
    const { ingredientId, unit } = this.newLine.controls;
    const ingredient = this.ingredientsById().get(ingredientId.value);
    if (ingredient && !unitBelongsTo(unit.value, ingredient.unitType)) {
      unit.setValue(defaultUnit(ingredient.unitType));
    }
  }

  /** Adds the prepared line to the dish. Also runs on Enter, instead of submitting the dish. */
  protected addLine(event?: Event): void {
    event?.preventDefault();
    const { ingredientId, quantity, unit } = this.newLine.controls;
    quantity.markAsTouched();
    if (!ingredientId.value || quantity.invalid) return;

    this.form.controls.lines.push(lineForm(ingredientId.value, quantity.value.trim(), unit.value));
    this.withoutIngredients.set(false);
    this.resetNewLine();
  }

  protected removeLine(index: number): void {
    this.form.controls.lines.removeAt(index);
    // Keeps what the user is typing, unless the editor was hidden because no ingredient was left.
    if (!this.newLine.controls.ingredientId.value) this.resetNewLine();
  }

  /** Empties the form, leaving it ready to create a dish. Also the "Cancelar" action. */
  protected startNew(): void {
    this.fillForm(null);
  }

  protected startEdit(dish: Dish): void {
    this.fillForm(dish);
  }

  protected async submit(): Promise<void> {
    // A second submit while the first one is being stored would save twice.
    if (this.saving()) return;
    this.form.markAllAsTouched();
    const { name, lines } = this.form.getRawValue();
    this.withoutIngredients.set(lines.length === 0);
    if (this.form.invalid || lines.length === 0) return;

    const dishLines: DishIngredient[] = lines.map(({ ingredientId, quantity, unit }) => ({
      ingredientId,
      // The quantity validator already accepted the text.
      quantity: parseQuantity(quantity) as number,
      unit,
    }));
    const editing = this.editing();
    this.saving.set(true);
    try {
      const saved = editing
        ? await this.dishes.update(editing.id, name, dishLines)
        : await this.dishes.create(name, dishLines);
      if (saved) this.startNew();
    } catch (cause) {
      if (!(cause instanceof DuplicateDishNameError)) throw cause;
      // Stays until the user changes the name, when the validators run again.
      this.form.controls.name.setErrors({ duplicate: true });
    } finally {
      this.saving.set(false);
      // Form state is not signal-based, so the OnPush view must be told about changes made after an await.
      this.changeDetector.markForCheck();
    }
  }

  /** Reads where the dish is planned, so the confirmation can warn about it, then asks. */
  protected async askDelete(dish: Dish): Promise<void> {
    this.planningError.set(null);
    let days: number;
    try {
      days = await this.planning.plannedDaysCount(dish.id);
    } catch (cause) {
      this.planningError.set(`No se pudo consultar el calendario: ${failureDetail(cause)}`);
      this.changeDetector.markForCheck();
      return;
    }
    this.plannedDays.set(days);
    this.pendingDelete.set(dish);
    const dialog = this.confirmDialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.changeDetector.markForCheck();
  }

  /** Removes a planned dish from the calendar first, so no planned day points to a deleted dish. */
  protected async confirmDelete(dish: Dish): Promise<void> {
    if (this.plannedDays() > 0) {
      try {
        await this.planning.unplan(dish.id);
      } catch (cause) {
        this.planningError.set(`No se pudo quitar el plato del calendario: ${failureDetail(cause)}`);
        this.closeDeleteDialog();
        this.changeDetector.markForCheck();
        return;
      }
    }
    const removed = await this.dishes.remove(dish.id);
    if (removed && this.editing()?.id === dish.id) this.startNew();
    this.closeDeleteDialog();
    this.changeDetector.markForCheck();
  }

  /** Also runs when the dialog is dismissed with Escape, through its `close` event. */
  protected closeDeleteDialog(): void {
    this.pendingDelete.set(null);
    this.plannedDays.set(0);
    const dialog = this.confirmDialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  /** Validation message for the dish name, once the user has touched or submitted it. */
  protected nameError(): string | null {
    const { touched, errors } = this.form.controls.name;
    if (!touched || !errors) return null;
    if (errors['required']) return DISH_NAME_MESSAGES.required;
    if (errors['too-long']) return DISH_NAME_MESSAGES['too-long'];
    if (errors['duplicate']) return DISH_NAME_MESSAGES.duplicate;
    return null;
  }

  /** Validation message for the quantity of a line, once the user has touched or submitted it. */
  protected quantityError(line: LineForm): string | null {
    const { touched, errors } = line.controls.quantity;
    if (!touched || !errors) return null;
    return errors['required'] ? QUANTITY_MESSAGES.required : QUANTITY_MESSAGES.invalid;
  }

  private async load(): Promise<void> {
    await Promise.all([this.ingredients.load(), this.dishes.load()]);
    this.resetNewLine();
    this.ready.set(true);
  }

  /** The lines of a dish whose ingredient exists, sorted by ingredient name. */
  private knownLines(dish: Dish): { ingredient: Ingredient; line: DishIngredient }[] {
    const ingredients = this.ingredientsById();
    return dish.ingredients
      .flatMap((line) => {
        const ingredient = ingredients.get(line.ingredientId);
        return ingredient ? [{ ingredient, line }] : [];
      })
      .sort((a, b) => byName(a.ingredient, b.ingredient));
  }

  private fillForm(dish: Dish | null): void {
    this.editing.set(dish);
    this.withoutIngredients.set(false);
    const lines = this.form.controls.lines;
    lines.clear();
    this.form.reset({ name: dish?.name ?? '' });
    for (const { line } of dish ? this.knownLines(dish) : []) {
      lines.push(lineForm(line.ingredientId, quantityToInput(line.quantity), line.unit));
    }
    this.resetNewLine();
  }

  /** Empties the new line and preselects the first ingredient that is not in the dish. */
  private resetNewLine(): void {
    this.newLine.reset({ ingredientId: this.availableIngredients()[0]?.id ?? '' });
    this.fitNewLineUnit();
  }
}
