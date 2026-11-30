import { describe, it, expect } from 'vitest';
import { hitungTargetTabungan, hitungDanaDarurat } from '../../src/lib/finance/savings';

describe('hitungTargetTabungan', () => {
  it('menghitung progres dan estimasi bulan tercapai', () => {
    const res = hitungTargetTabungan(3_000_000, 1_000_000, 500_000);
    expect(res.remainingAmount).toBe(2_000_000);
    expect(res.progressPct).toBe(33);
    expect(res.estimatedMonths).toBe(4);
  });

  it('mengembalikan 100% dan 0 bulan jika sudah tercapai', () => {
    const res = hitungTargetTabungan(1_000_000, 1_200_000, 200_000);
    expect(res.remainingAmount).toBe(0);
    expect(res.progressPct).toBe(100);
    expect(res.estimatedMonths).toBe(0);
  });

  it('mengembalikan estimatedMonths null jika rencana bulanan 0', () => {
    const res = hitungTargetTabungan(1_000_000, 200_000, 0);
    expect(res.estimatedMonths).toBeNull();
  });
});

describe('hitungDanaDarurat', () => {
  it('menghitung target minimal 3x dan ideal 6x', () => {
    const res = hitungDanaDarurat(4_000_000, 6_000_000);
    expect(res.minTarget).toBe(12_000_000);
    expect(res.idealTarget).toBe(24_000_000);
    expect(res.progressMinPct).toBe(50);
    expect(res.status).toBe('belum-aman');
  });

  it('status cukup jika >= 3x dan < 6x', () => {
    const res = hitungDanaDarurat(3_000_000, 10_000_000);
    expect(res.status).toBe('cukup');
  });

  it('status ideal jika >= 6x', () => {
    const res = hitungDanaDarurat(3_000_000, 18_000_000);
    expect(res.status).toBe('ideal');
  });
});
