/** Number of chip color pairs of the design tokens (`--cc-chip-{n}-bg` / `--cc-chip-{n}-fg`). */
export const CHIP_COLOR_COUNT = 8;

/**
 * The chip color pair of a dish, 1 to 8. It only depends on the dish id, so a dish has the same
 * color in the panel, in the calendar and in the printed month, and keeps it when renamed.
 */
export function chipColor(dishId: string): number {
  // FNV-1a, 32 bits: small, and it spreads similar ids (UUIDs, consecutive names) well.
  let hash = 0x811c9dc5;
  for (let index = 0; index < dishId.length; index++) {
    hash ^= dishId.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  // Fold the high bits in: the lowest bits of FNV alone are its weakest.
  hash ^= hash >>> 16;
  return ((hash >>> 0) % CHIP_COLOR_COUNT) + 1;
}
