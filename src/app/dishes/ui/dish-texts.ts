import { Unit } from '../domain/dish';
import { DishNameProblem } from '../domain/dish-name';
import { QuantityProblem } from '../domain/quantity';

export const UNIT_LABELS: Record<Unit, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  ud: 'ud.',
};

export const QUANTITY_MESSAGES: Record<QuantityProblem, string> = {
  required: 'La cantidad es obligatoria.',
  invalid: 'Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales.',
};

export const DISH_NAME_MESSAGES: Record<DishNameProblem | 'duplicate', string> = {
  required: 'El nombre es obligatorio.',
  'too-long': 'Máximo 80 caracteres.',
  duplicate: 'Ya existe un plato con ese nombre.',
};

export const DISH_WITHOUT_INGREDIENTS_MESSAGE = 'Añade al menos un ingrediente.';
