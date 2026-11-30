import { describe, it, expect } from 'vitest';
import { formatRupiah, parseRupiah, formatTanggal, getBulanTahun, selisihHari } from '../../src/lib/finance/format';

describe('formatRupiah', () => {
  it('memformat angka biasa', () => {
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(500)).toBe('Rp 500');
    expect(formatRupiah(0)).toBe('Rp 0');
  });

  it('membulatkan desimal', () => {
    expect(formatRupiah(1250000.9)).toBe('Rp 1.250.001');
    expect(formatRupiah(999.4)).toBe('Rp 999');
  });

  it('tanpa simbol jika withSymbol=false', () => {
    expect(formatRupiah(1250000, false)).toBe('1.250.000');
  });
});

describe('parseRupiah', () => {
  it('mem-parse string Rupiah', () => {
    expect(parseRupiah('Rp 1.250.000')).toBe(1250000);
    expect(parseRupiah('1.250.000')).toBe(1250000);
    expect(parseRupiah('500')).toBe(500);
    expect(parseRupiah('')).toBe(0);
  });
});

describe('formatTanggal', () => {
  it('format panjang', () => {
    const result = formatTanggal(new Date(2024, 0, 15));
    expect(result).toMatch(/15/);
    expect(result).toMatch(/Januari/i);
    expect(result).toMatch(/2024/);
  });

  it('format pendek', () => {
    const result = formatTanggal(new Date(2024, 0, 15), 'short');
    expect(result).toMatch(/15/);
    expect(result).toMatch(/Jan/i);
  });

  it('format bulan-tahun', () => {
    const result = formatTanggal(new Date(2024, 0, 15), 'month-year');
    expect(result).toMatch(/Januari/i);
    expect(result).toMatch(/2024/);
  });

  it('mengembalikan - untuk tanggal tidak valid', () => {
    expect(formatTanggal('invalid-date')).toBe('-');
  });
});

describe('getBulanTahun', () => {
  it('mengembalikan format YYYY-MM', () => {
    expect(getBulanTahun(new Date(2024, 0, 15))).toBe('2024-01');
    expect(getBulanTahun(new Date(2024, 11, 31))).toBe('2024-12');
  });
});

describe('selisihHari', () => {
  it('menghitung hari ke depan', () => {
    const dari = new Date(2024, 0, 1);
    const ke = new Date(2024, 0, 10);
    expect(selisihHari(dari, ke)).toBe(9);
  });

  it('menghitung hari ke belakang (negatif)', () => {
    const dari = new Date(2024, 0, 10);
    const ke = new Date(2024, 0, 1);
    expect(selisihHari(dari, ke)).toBe(-9);
  });

  it('hari yang sama menghasilkan 0', () => {
    const d = new Date(2024, 5, 15);
    expect(selisihHari(d, d)).toBe(0);
  });
});
