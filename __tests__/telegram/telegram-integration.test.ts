import { describe, expect, it } from 'vitest';
import { parseAmount, parseTelegramTransaction } from '@/lib/telegram/parser';
import { classifyTransactionCategory } from '@/lib/constants/categories';

describe('Telegram Amount Parser', () => {
  it('parses Indonesian short numbers and decimals accurately', () => {
    expect(parseAmount('20k')).toBe(20_000);
    expect(parseAmount('20rb')).toBe(20_000);
    expect(parseAmount('20 ribu')).toBe(20_000);
    expect(parseAmount('20000')).toBe(20_000);
    expect(parseAmount('20.000')).toBe(20_000);
    expect(parseAmount('1 juta')).toBe(1_000_000);
    expect(parseAmount('1.5 jt')).toBe(1_500_000);
    expect(parseAmount('1,5jt')).toBe(1_500_000);
    expect(parseAmount('Rp 150.000')).toBe(150_000);
  });
});

describe('Telegram Natural Language Transaction Parser', () => {
  it('parses natural expense sentences', () => {
    const r1 = parseTelegramTransaction('Pengeluaran hari ini untuk makan yaitu 20k.', 'pelajar');
    expect(r1.status).toBe('ok');
    if (r1.status === 'ok') {
      expect(r1.type).toBe('expense');
      expect(r1.amount).toBe(20_000);
      expect(r1.categoryId).toBe('makan');
      expect(r1.description.toLowerCase()).toContain('makan');
    }

    const r2 = parseTelegramTransaction('Beli bensin 30 ribu.', 'pelajar');
    expect(r2.status).toBe('ok');
    if (r2.status === 'ok') {
      expect(r2.type).toBe('expense');
      expect(r2.amount).toBe(30_000);
      expect(r2.categoryId).toBe('transport');
    }

    const r3 = parseTelegramTransaction('Tadi beli kopi 15rb.', 'pelajar');
    expect(r3.status).toBe('ok');
    if (r3.status === 'ok') {
      expect(r3.type).toBe('expense');
      expect(r3.amount).toBe(15_000);
      expect(r3.categoryId).toBe('jajan');
    }

    const r4 = parseTelegramTransaction('Bayar listrik 150 ribu.', 'keluarga');
    expect(r4.status).toBe('ok');
    if (r4.status === 'ok') {
      expect(r4.type).toBe('expense');
      expect(r4.amount).toBe(150_000);
      expect(r4.categoryId).toBe('tagihan');
    }

    const r5 = parseTelegramTransaction('Beli kebutuhan kuliah 75k.', 'pelajar');
    expect(r5.status).toBe('ok');
    if (r5.status === 'ok') {
      expect(r5.type).toBe('expense');
      expect(r5.amount).toBe(75_000);
      expect(r5.categoryId).toBe('kuliah');
    }
  });

  it('parses natural income sentences', () => {
    const r1 = parseTelegramTransaction('Gaji freelance 500 ribu.', 'pelajar');
    expect(r1.status).toBe('ok');
    if (r1.status === 'ok') {
      expect(r1.type).toBe('income');
      expect(r1.amount).toBe(500_000);
      expect(r1.categoryId).toBe('gaji');
    }

    const r2 = parseTelegramTransaction('Dapat uang dari orang tua 1 juta.', 'pelajar');
    expect(r2.status).toBe('ok');
    if (r2.status === 'ok') {
      expect(r2.type).toBe('income');
      expect(r2.amount).toBe(1_000_000);
      expect(r2.categoryId).toBe('kiriman');
    }

    const r3 = parseTelegramTransaction('Pemasukan jualan 250k.', 'umkm');
    expect(r3.status).toBe('ok');
    if (r3.status === 'ok') {
      expect(r3.type).toBe('income');
      expect(r3.amount).toBe(250_000);
      expect(r3.categoryId).toBe('penjualan');
    }

    const r4 = parseTelegramTransaction('Dapat bonus 100 ribu.', 'keluarga');
    expect(r4.status).toBe('ok');
    if (r4.status === 'ok') {
      expect(r4.type).toBe('income');
      expect(r4.amount).toBe(100_000);
      expect(r4.categoryId).toBe('bonus');
    }
  });

  it('requests clarification instead of inventing data when incomplete', () => {
    const missingAmt = parseTelegramTransaction('makan siang', 'pelajar');
    expect(missingAmt.status).toBe('incomplete');
    if (missingAmt.status === 'incomplete') {
      expect(missingAmt.missing).toBe('amount');
    }

    const missingDesc = parseTelegramTransaction('20k', 'pelajar');
    expect(missingDesc.status).toBe('incomplete');
    if (missingDesc.status === 'incomplete') {
      expect(missingDesc.missing).toBe('description');
    }

    const missingType = parseTelegramTransaction('budi 50rb', 'pelajar');
    expect(missingType.status).toBe('incomplete');
    if (missingType.status === 'incomplete') {
      expect(missingType.missing).toBe('type');
    }

    const unknown = parseTelegramTransaction('halo selamat pagi', 'pelajar');
    expect(unknown.status).toBe('unrecognized');
  });

  it('classifies categories consistently with active mode', () => {
    expect(classifyTransactionCategory('expense', 'beli tepung stok', 'umkm').id).toBe('bahan');
    expect(classifyTransactionCategory('expense', 'bayar spp anak', 'keluarga').id).toBe('sekolah');
  });
});
