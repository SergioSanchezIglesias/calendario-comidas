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
import { ignoreRepeatedClick } from '../../shared/ui/repeated-click';
import { DuplicateIngredientNameError, IngredientInUseError } from '../domain/ingredient-errors';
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

function inUseMessage(error: IngredientInUseError): string {
  const blocked =
    error.attempted === 'delete' ? 'No se puede eliminar' : 'No se puede cambiar el tipo de unidad de';
  return `${blocked} «${error.ingredientName}»: lo usan estos platos: ${error.dishNames.join(', ')}.`;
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
  protected readonly ignoreRepeatedClick = ignoreRepeatedClick;

  protected readonly createForm = ingredientForm();
  protected readonly editForm = ingredientForm();
  /** Id of the row shown as an inline form, if any. */
  protected readonly editingId = signal<string | null>(null);
  /** Ingredient waiting for the delete confirmation, if any. */
  protected readonly pendingDelete = signal<Ingredient | null>(null);
  /** True while a form is being saved; its submit button is disabled meanwhile. */
  protected readonly saving = signal(false);
  /** Why the last delete was blocked by the dishes using the ingredient, if it was. */
  protected readonly deleteBlocked = signal<string | null>(null);
  /** Why the unit type of the ingredient being edited cannot change, after a blocked save. */
  protected readonly unitTypeBlocked = signal<string | null>(null);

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
    this.unitTypeBlocked.set(null);
    this.editingId.set(ingredient.id);
  }

  protected async saveEdit(id: string): Promise<void> {
    if (await this.save(this.editForm, (name, unitType) => this.catalog.update(id, name, unitType))) {
      this.editingId.set(null);
    }
  }

  protected cancelEdit(): void {
    this.unitTypeBlocked.set(null);
    this.editingId.set(null);
  }

  protected askDelete(ingredient: Ingredient): void {
    this.deleteBlocked.set(null);
    this.pendingDelete.set(ingredient);
    this.confirmDialog().nativeElement.showModal();
  }

  protected async confirmDelete(ingredient: Ingredient): Promise<void> {
    try {
      const removed = await this.catalog.remove(ingredient.id);
      if (removed && this.editingId() === ingredient.id) this.cancelEdit();
    } catch (cause) {
      if (!(cause instanceof IngredientInUseError)) throw cause;
      // Shown in the page once the dialog is closed.
      this.deleteBlocked.set(inUseMessage(cause));
    } finally {
      this.closeDeleteDialog();
    }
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
    // A second submit while the first one is being stored would save twice.
    if (this.saving()) return false;
    form.markAllAsTouched();
    if (form.invalid) return false;

    const { name, unitType } = form.getRawValue();
    this.unitTypeBlocked.set(null);
    this.saving.set(true);
    try {
      return await store(name, unitType);
    } catch (cause) {
      if (cause instanceof IngredientInUseError) {
        this.unitTypeBlocked.set(inUseMessage(cause));
        return false;
      }
      if (!(cause instanceof DuplicateIngredientNameError)) throw cause;
      // Stays until the user changes the name, when the validators run again.
      form.controls.name.setErrors({ duplicate: true });
      return false;
    } finally {
      this.saving.set(false);
      // Form state is not signal-based, so the OnPush view must be told about changes made after an await.
      this.changeDetector.markForCheck();
    }
  }
}
