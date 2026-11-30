import { describe, it, expect } from 'vitest';
import { hitungHpp, hitungBep } from '../../src/lib/finance/hpp';

describe('hitungHpp', () => {
  it('menghitung HPP sederhana dari 1 bahan baku', () => {
    const result = hitungHpp(
      [{ name: 'Tepung', quantity: 0.5, unitPrice: 10_000 }], // 0.5 kg × Rp 10.000
      2_000,   // biaya produksi (kemasan, gas)
      30,      // margin 30%
    );
    expect(result.materialsCost).toBe(5_000);
    expect(result.hpp).toBe(7_000);
    expect(result.suggestedPriceMarkup).toBe(9_100); // 7000 × 1.30 = 9100
    expect(result.suggestedPriceMargin).toBe(10_000); // ceil(7000 / 0.70)
  });

  it('menghitung HPP dari beberapa bahan baku', () => {
    const result = hitungHpp(
      [
        { name: 'Tepung', quantity: 0.5, unitPrice: 10_000 },   // 5000
        { name: 'Gula', quantity: 0.2, unitPrice: 15_000 },     // 3000
        { name: 'Mentega', quantity: 0.1, unitPrice: 30_000 },  // 3000
      ],
      5_000,   // biaya produksi
      25,      // margin 25%
    );
    expect(result.materialsCost).toBe(11_000);
    expect(result.hpp).toBe(16_000);
    expect(result.suggestedPriceMarkup).toBe(20_000); // 16000 × 1.25
    expect(result.suggestedPriceMargin).toBe(21_334); // ceil(16000 / 0.75)
  });

  it('menghitung profitPerUnit jika selling_price diberikan', () => {
    const result = hitungHpp(
      [{ name: 'Bahan', quantity: 1, unitPrice: 5_000 }],
      1_000,
      30,
      10_000, // harga jual
    );
    expect(result.hpp).toBe(6_000);
    expect(result.profitPerUnit).toBe(4_000);
  });

  it('margin 0% menghasilkan harga jual = HPP', () => {
    const result = hitungHpp(
      [{ name: 'Bahan', quantity: 1, unitPrice: 10_000 }],
      0,
      0,
    );
    expect(result.suggestedPriceMarkup).toBe(10_000);
  });
});

describe('hitungBep', () => {
  it('menghitung BEP unit dan rupiah', () => {
    // BEP = 2.000.000 / (15.000 - 7.000) = 250 unit
    const result = hitungBep(2_000_000, 7_000, 15_000);
    expect(result.bepUnit).toBe(250);
    expect(result.bepRupiah).toBe(3_750_000);
    expect(result.contributionMarginPerUnit).toBe(8_000);
  });

  it('mengembalikan Infinity jika harga jual <= HPP', () => {
    const result = hitungBep(1_000_000, 10_000, 8_000);
    expect(result.bepUnit).toBe(Infinity);
    expect(result.bepRupiah).toBe(Infinity);
  });

  it('menghitung contribution margin ratio', () => {
    const result = hitungBep(1_000_000, 6_000, 10_000);
    expect(result.contributionMarginRatio).toBeCloseTo(0.4);
  });
});
