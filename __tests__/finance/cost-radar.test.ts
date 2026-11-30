import { describe, it, expect } from 'vitest';
import { analyzeCostRadar, type TransactionForRadar } from '../../src/lib/finance/cost-radar';

const makeDate = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
};

describe('analyzeCostRadar — Sinyal Lonjakan Kategori', () => {
  it('mendeteksi lonjakan > 30% dari bulan lalu', () => {
    const thisMonth: TransactionForRadar[] = [
      { id: '1', categoryId: 'makan', categoryName: 'Makan & Minum', amount: 650_000, transactionDate: makeDate(5) },
    ];
    const lastMonth: TransactionForRadar[] = [
      { id: '2', categoryId: 'makan', categoryName: 'Makan & Minum', amount: 400_000, transactionDate: makeDate(35) },
    ];
    const signals = analyzeCostRadar(thisMonth, lastMonth);
    const spike = signals.find((s) => s.type === 'spike' && s.categoryId === 'makan');
    expect(spike).toBeDefined();
    // 650000 vs 400000 → 62.5% naik → danger
    expect(spike?.severity).toBe('danger');
  });

  it('tidak mendeteksi lonjakan jika kenaikan <= 30%', () => {
    const thisMonth: TransactionForRadar[] = [
      { id: '1', categoryId: 'makan', categoryName: 'Makan & Minum', amount: 500_000, transactionDate: makeDate(5) },
    ];
    const lastMonth: TransactionForRadar[] = [
      { id: '2', categoryId: 'makan', categoryName: 'Makan & Minum', amount: 400_000, transactionDate: makeDate(35) },
    ];
    const signals = analyzeCostRadar(thisMonth, lastMonth);
    const spike = signals.find((s) => s.type === 'spike' && s.categoryId === 'makan');
    expect(spike).toBeUndefined();
  });

  it('mendeteksi kategori > 40% dari total jika tidak ada riwayat bulan lalu', () => {
    const thisMonth: TransactionForRadar[] = [
      { id: '1', categoryId: 'hiburan', categoryName: 'Hiburan', amount: 500_000, transactionDate: makeDate(5) },
      { id: '2', categoryId: 'makan', categoryName: 'Makan & Minum', amount: 300_000, transactionDate: makeDate(3) },
    ];
    const signals = analyzeCostRadar(thisMonth, []);
    const spike = signals.find((s) => s.type === 'spike' && s.categoryId === 'hiburan');
    expect(spike).toBeDefined(); // 500000/800000 = 62.5% > 40%
  });
});

describe('analyzeCostRadar — Sinyal Kebocoran Kecil Berulang', () => {
  it('mendeteksi >= 4 transaksi kecil dalam 7 hari', () => {
    const kecil: TransactionForRadar[] = Array.from({ length: 5 }, (_, i) => ({
      id: `k${i}`,
      categoryId: 'kopi',
      categoryName: 'Kopi & Jajan',
      amount: 15_000,
      transactionDate: makeDate(i), // hari-hari terakhir
    }));
    const signals = analyzeCostRadar(kecil, []);
    const leak = signals.find((s) => s.type === 'leak' && s.categoryId === 'kopi');
    expect(leak).toBeDefined();
    expect(leak?.details.transactionCount).toBe(5);
  });

  it('tidak mendeteksi jika transaksi kecil < 4 kali', () => {
    const kecil: TransactionForRadar[] = Array.from({ length: 3 }, (_, i) => ({
      id: `k${i}`,
      categoryId: 'kopi',
      categoryName: 'Kopi & Jajan',
      amount: 15_000,
      transactionDate: makeDate(i),
    }));
    const signals = analyzeCostRadar(kecil, []);
    const leak = signals.find((s) => s.type === 'leak');
    expect(leak).toBeUndefined();
  });

  it('tidak mendeteksi transaksi kecil yang lebih dari 7 hari lalu', () => {
    const kecil: TransactionForRadar[] = Array.from({ length: 5 }, (_, i) => ({
      id: `k${i}`,
      categoryId: 'kopi',
      categoryName: 'Kopi & Jajan',
      amount: 15_000,
      transactionDate: makeDate(10 + i), // lebih dari 7 hari lalu
    }));
    const signals = analyzeCostRadar(kecil, []);
    const leak = signals.find((s) => s.type === 'leak');
    expect(leak).toBeUndefined();
  });

  it('tidak menghitung transaksi > Rp 25.000 sebagai kebocoran kecil', () => {
    const besar: TransactionForRadar[] = Array.from({ length: 5 }, (_, i) => ({
      id: `b${i}`,
      categoryId: 'makan',
      categoryName: 'Makan & Minum',
      amount: 30_000,
      transactionDate: makeDate(i),
    }));
    const signals = analyzeCostRadar(besar, []);
    const leak = signals.find((s) => s.type === 'leak');
    expect(leak).toBeUndefined();
  });
});
