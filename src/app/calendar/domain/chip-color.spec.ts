import { CHIP_COLOR_COUNT, chipColor } from './chip-color';

describe('chipColor', () => {
  it('is stable for the same dish id', () => {
    const id = '0b9f6c1e-5a43-4d0e-9a51-0d6d8f6a2f11';

    expect(chipColor(id)).toBe(chipColor(id));
    expect(chipColor('paella')).toBe(chipColor('paella'));
  });

  it('is always one of the 8 chip pairs', () => {
    expect(CHIP_COLOR_COUNT).toBe(8);
    for (let index = 0; index < 200; index++) {
      const color = chipColor(`dish-${index}`);
      expect(Number.isInteger(color)).toBe(true);
      expect(color).toBeGreaterThanOrEqual(1);
      expect(color).toBeLessThanOrEqual(8);
    }
  });

  it('spreads different ids over every pair', () => {
    const used = new Set(Array.from({ length: 200 }, (_, index) => chipColor(`dish-${index}`)));

    expect(used.size).toBe(8);
  });
});
