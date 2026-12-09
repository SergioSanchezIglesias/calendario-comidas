import { shoppingListText } from './shopping-text';

describe('shoppingListText', () => {
  it('writes the title and one line per entry, in order', () => {
    expect(
      shoppingListText('Del 7 dic 2026 al 13 dic 2026', [
        { name: 'Arroz', amount: '1,2 kg' },
        { name: 'Huevo', amount: '6 ud.' },
      ]),
    ).toBe('Lista de la compra — Del 7 dic 2026 al 13 dic 2026\n- Arroz: 1,2 kg\n- Huevo: 6 ud.');
  });
});
