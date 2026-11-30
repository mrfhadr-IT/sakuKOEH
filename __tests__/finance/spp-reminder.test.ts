import { describe, it, expect } from 'vitest';
import { hitungSppStatus, type ChildSpp } from '../../src/lib/finance/spp-reminder';

const anak: ChildSpp[] = [
  { childId: 'a1', childName: 'Budi', schoolName: 'SD Maju', sppAmount: 350_000, sppDueDay: 10 },
  { childId: 'a2', childName: 'Sari', schoolName: 'SMP Sejahtera', sppAmount: 450_000, sppDueDay: 15 },
];

describe('hitungSppStatus', () => {
  it('mengembalikan status aman jika jatuh tempo > 7 hari', () => {
    const today = new Date(2024, 0, 2); // 2 Januari, jatuh tempo tgl 10 & 15
    const statuses = hitungSppStatus(anak, new Set(), today);
    expect(statuses).toHaveLength(2);
    expect(statuses[0].status).toBe('aman'); // Budi, tgl 10, sisa 8 hari
    expect(statuses[1].status).toBe('aman'); // Sari, tgl 15, sisa 13 hari
  });

  it('mengembalikan jatuh-tempo-segera jika <= 7 hari', () => {
    const today = new Date(2024, 0, 8); // 8 Januari, Budi jatuh tempo tgl 10 (2 hari lagi)
    const statuses = hitungSppStatus(anak, new Set(), today);
    const budi = statuses.find((s) => s.childId === 'a1');
    expect(budi?.status).toBe('jatuh-tempo-segera');
    expect(budi?.sisaHari).toBe(2);
  });

  it('mengembalikan terlambat jika sudah lewat jatuh tempo', () => {
    const today = new Date(2024, 0, 20); // 20 Januari, Budi jatuh tempo tgl 10 (10 hari terlambat)
    const statuses = hitungSppStatus(anak, new Set(), today);
    const budi = statuses.find((s) => s.childId === 'a1');
    expect(budi?.status).toBe('terlambat');
    expect(budi?.sisaHari).toBe(-10);
  });

  it('mengecualikan anak yang sudah membayar', () => {
    const today = new Date(2024, 0, 8);
    const sudahBayar = new Set<string>(['a1']); // Budi sudah bayar
    const statuses = hitungSppStatus(anak, sudahBayar, today);
    expect(statuses).toHaveLength(1);
    expect(statuses[0].childId).toBe('a2');
  });

  it('mengurutkan: terlambat/terdekat dulu', () => {
    const today = new Date(2024, 0, 12); // Budi terlambat (tgl 10), Sari 3 hari lagi
    const statuses = hitungSppStatus(anak, new Set(), today);
    expect(statuses[0].childId).toBe('a1'); // Budi terlambat → index 0
    expect(statuses[0].sisaHari).toBe(-2);
    expect(statuses[1].childId).toBe('a2');
  });

  it('mengembalikan billingMonth yang benar', () => {
    const today = new Date(2024, 2, 5); // Maret 2024
    const statuses = hitungSppStatus(anak, new Set(), today);
    expect(statuses[0].billingMonth).toBe('2024-03');
  });
});
