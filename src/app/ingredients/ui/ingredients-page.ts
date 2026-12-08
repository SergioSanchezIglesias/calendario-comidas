import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { IngredientCatalog } from '../application/ingredient-catalog';
import { Ingredient, UNIT_TYPES, UnitType } from '../domain/ingredient';
import { DuplicateIngredientNameError } from '../domain/ingredient-errors';
import { validateIngredientName } from '../domain/ingredient-name';
import { UNIT_TYPE_LABELS } from './unit-type-labels';

type IngredientForm = FormGroup<{ name: FormControl<string>; unitType: FormControl<UnitType> }>;

/** Applies the domain name rules to a form control. */
function ingredientNameValidator(control: AbstractControl<string>): ValidationErrors | null {
  const problem = validateIngredientName(control.value);
  return problem ? { [problem]: true } : null;
}

function ingredientForm(): IngredientForm {
  return new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [ingredientNameValidator] }),
    unitType: new FormControl<UnitType>('mass', { nonNullable: true }),
  });
}

@Component({
  selector: 'app-ingredients-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ingredients-page.html',
  styleUrl: './ingredients-page.scss',
})
export class IngredientsPage {
  protected readonly catalog = inject(IngredientCatalog);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly confirmDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('confirmDialog');

  protected readonly unitTypes = UNIT_TYPES;
  protected readonly unitTypeLabels = UNIT_TYPE_LABELS;

  protected readonly createForm = ingredientForm();
  protected readonly editForm = ingredientForm();
  /** Id of the row shown as an inline form, if any. */
  protected readonly editingId = signal<string | null>(null);
  /** Ingredient waiting for the delete confirmation, if any. */
  protected readonly pendingDelete = signal<Ingredient | null>(null);

  constructor() {
    void this.catalog.load();
  }

  protected async add(): Promise<void> {
    if (await this.save(this.createForm, (name, unitType) => this.catalog.create(name, unitType))) {
      this.createForm.reset();
    }
  }

  protected startEdit(ingredient: Ingredient): void {
    this.editForm.reset({ name: ingredient.name, unitType: ingredient.unitType });
    this.editingId.set(ingredient.id);
  }

  protected async saveEdit(id: string): Promise<void> {
    if (await this.save(this.editForm, (name, unitType) => this.catalog.update(id, name, unitType))) {
      this.editingId.set(null);
    }
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
  }

  protected askDelete(ingredient: Ingredient): void {
    this.pendingDelete.set(ingredient);
    this.confirmDialog().nativeElement.showModal();
  }

  protected async confirmDelete(ingredient: Ingredient): Promise<void> {
    await this.catalog.remove(ingredient.id);
    if (this.editingId() === ingredient.id) this.editingId.set(null);
    this.closeDeleteDialog();
  }

  /** Also runs when the dialog is dismissed with Escape, through its `close` event. */
  protected closeDeleteDialog(): void {
    this.pendingDelete.set(null);
    const dialog = this.confirmDialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  /** Validation message for the name of a form, once the user has touched or submitted it. */
  protected nameError(form: IngredientForm): string | null {
    const { touched, errors } = form.controls.name;
    if (!touched || !errors) return null;
    if (errors['required']) return 'El nombre es obligatorio.';
    if (errors['too-long']) return 'Máximo 60 caracteres.';
    if (errors['duplicate']) return 'Ya existe un ingrediente con ese nombre.';
    return null;
  }

  /** Validates and saves a form. Resolves to `true` only when the ingredient was stored. */
  private async save(
    form: IngredientForm,
    store: (name: string, unitType: UnitType) => Promise<boolean>,
  ): Promise<boolean> {
    form.markAllAsTouched();
    if (form.invalid) return false;

    const { name, unitType } = form.getRawValue();
    try {
      return await store(name, unitType);
    } catch (cause) {
      if (!(cause instanceof DuplicateIngredientNameError)) throw cause;
      // Stays until the user changes the name, when the validators run again.
      form.controls.name.setErrors({ duplicate: true });
      return false;
    } finally {
      // Form state is not signal-based, so the OnPush view must be told about changes made after an await.
      this.changeDetector.markForCheck();
    }
  }
}
