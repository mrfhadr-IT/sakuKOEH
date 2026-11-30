import { describe, it, expect } from 'vitest';
import { hitungBatasHarian } from '../../src/lib/finance/daily-limit';

describe('hitungBatasHarian', () => {
  it('menghitung batas harian dengan benar', () => {
    // Kiriman tanggal 1 bulan depan, hari ini tanggal 21, sisa 10 hari
    const today = new Date(2024, 0, 21); // 21 Januari 2024
    const result = hitungBatasHarian({ sisaUang: 500_000, tanggalKiriman: 1, today });
    expect(result.sisaHari).toBe(11); // 21 Jan sampai 1 Feb = 11 hari inklusif
    expect(result.batasHarian).toBe(Math.floor(500_000 / 11));
    expect(result.sisaUang).toBe(500_000);
  });

  it('status aman jika batas harian cukup', () => {
    const today = new Date(2024, 0, 10); // 10 Januari
    const result = hitungBatasHarian({ sisaUang: 1_500_000, tanggalKiriman: 1, today });
    // Sisa 22 hari (10 Jan sampai 1 Feb), batas = floor(1500000/22) = 68.181 → aman
    expect(result.status).toBe('aman');
  });

  it('status hati-hati jika batas harian 20.000 - 50.000', () => {
    const today = new Date(2024, 0, 20); // 20 Januari
    // Kiriman tgl 1, sisa 12 hari
    const result = hitungBatasHarian({ sisaUang: 400_000, tanggalKiriman: 1, today });
    // batas = floor(400000/12) = 33.333 → hati-hati
    expect(result.status).toBe('hati-hati');
  });

  it('status kritis jika sisa uang 0', () => {
    const today = new Date(2024, 0, 20);
    const result = hitungBatasHarian({ sisaUang: 0, tanggalKiriman: 1, today });
    expect(result.status).toBe('kritis');
    expect(result.batasHarian).toBe(0);
  });

  it('kiriman masih di bulan ini jika tanggalKiriman > hari ini', () => {
    const today = new Date(2024, 0, 10); // 10 Januari
    const result = hitungBatasHarian({ sisaUang: 300_000, tanggalKiriman: 25, today }); // kiriman tgl 25
    // Sisa 15 hari (10-25 Jan)
    expect(result.sisaHari).toBe(15);
    expect(result.batasHarian).toBe(Math.floor(300_000 / 15));
  });
});
