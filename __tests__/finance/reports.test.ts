import { describe, it, expect } from 'vitest';
import { buildMonthlyReport, type ReportTransactionInput } from '../../src/lib/finance/reports';

describe('buildMonthlyReport', () => {
  const sample: ReportTransactionInput[] = [
    { id: '1', type: 'income', amount: 5_000_000, transactionDate: '2026-11-01', categoryName: 'Gaji' },
    { id: '2', type: 'expense', amount: 1_500_000, transactionDate: '2026-11-02', categoryName: 'Belanja Bulanan' },
    { id: '3', type: 'expense', amount: 500_000, transactionDate: '2026-11-02', categoryName: 'Hiburan' },
    { id: '4', type: 'transfer', amount: 1_000_000, transactionDate: '2026-11-03', categoryName: 'Transfer' },
  ];

  it('menghitung total pemasukan, pengeluaran, dan arus kas bersih tanpa menghitung transfer', () => {
    const r = buildMonthlyReport(sample);
    expect(r.totalIncome).toBe(5_000_000);
    expect(r.totalExpense).toBe(2_000_000);
    expect(r.netCashFlow).toBe(3_000_000);
  });

  it('mengelompokkan seri harian dan kategori terurut dari terbesar', () => {
    const r = buildMonthlyReport(sample);
    expect(r.dailySeries).toHaveLength(2);
    expect(r.expenseByCategory[0]).toEqual({ name: 'Belanja Bulanan', value: 1_500_000, pct: 75 });
    expect(r.expenseByCategory[1]).toEqual({ name: 'Hiburan', value: 500_000, pct: 25 });
  });

  it('memisahkan kebutuhan vs keinginan', () => {
    const r = buildMonthlyReport(sample);
    expect(r.needsVsWants.needs).toBe(1_500_000);
    expect(r.needsVsWants.wants).toBe(500_000);
    expect(r.needsVsWants.needsPct).toBe(75);
    expect(r.needsVsWants.wantsPct).toBe(25);
  });
});
