import { describe, expect, it } from 'vitest';
import {
  classifyTransactionCategory,
  DEFAULT_EXPENSE_CATEGORIES,
} from '@/lib/constants/categories';
import { hitungBatasHarian } from '@/lib/finance/daily-limit';

describe('Kategori Pelajar & Batas Harian Anak Kos', () => {
  it('memisahkan kategori Kos dari Belanja dan memakai nama Transportasi', () => {
    const pelajarCats = DEFAULT_EXPENSE_CATEGORIES.pelajar;
    const transport = pelajarCats.find((c) => c.id === 'transport');
    const kos = pelajarCats.find((c) => c.id === 'kos');
    const belanja = pelajarCats.find((c) => c.id === 'belanja');

    expect(transport?.n).toBe('Transportasi');
    expect(transport?.s).not.toContain('KRL & Ojol');
    expect(kos).toBeDefined();
    expect(kos?.n).toBe('Kos');
    expect(belanja?.s).not.toContain('Kos');
  });

  it('mengklasifikasikan biaya kos dan internet ke kategori kos', () => {
    expect(classifyTransactionCategory('expense', 'Bayar sewa kos bulan ini', 'pelajar').id).toBe('kos');
    expect(classifyTransactionCategory('expense', 'Beli paket kuota internet', 'pelajar').id).toBe('kos');
    expect(classifyTransactionCategory('expense', 'Naik ojol ke kampus', 'pelajar').id).toBe('transport');
  });

  it('menyisihkan kewajiban biaya tetap kos saat menghitung batas harian', () => {
    const res = hitungBatasHarian({
      sisaUang: 1_500_000,
      tanggalKiriman: 1,
      kewajibanBelumDibayar: 700_000,
      today: new Date(2026, 11, 17), // 17 Des -> 15 hari ke 1 Jan
    });
    expect(res.danaFleksibel).toBe(800_000);
    expect(res.batasHarian).toBe(Math.floor(800_000 / 15));
  });
});
