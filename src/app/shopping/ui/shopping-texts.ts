import { formatQuantity } from '../../dishes/domain/quantity';
import { UNIT_LABELS } from '../../dishes/ui/dish-texts';
import { Amount } from '../domain/units';

export const RANGE_ORDER_MESSAGE = 'La fecha «Desde» no puede ser posterior a «Hasta».';
export const COPIED_MESSAGE = 'Lista copiada.';
export const COPY_FAILED_MESSAGE =
  'No se pudo copiar automáticamente. Selecciona el texto y cópialo.';

/** An amount as shown to the user: "1,2 kg", "999 g", "2 ud.". */
export function formatAmount({ quantity, unit }: Amount): string {
  return `${formatQuantity(quantity)} ${UNIT_LABELS[unit]}`;
}
