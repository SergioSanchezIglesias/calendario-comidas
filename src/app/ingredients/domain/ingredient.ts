/** How an ingredient is measured. Fixed per ingredient; dishes pick a unit inside this type. */
export type UnitType = 'mass' | 'volume' | 'unit';

export const UNIT_TYPES: readonly UnitType[] = ['mass', 'volume', 'unit'];

export interface Ingredient {
  readonly id: string;
  /** Stored as typed, after trimming and collapsing whitespace. */
  readonly name: string;
  readonly unitType: UnitType;
}
