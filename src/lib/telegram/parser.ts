/**
 * Parser bahasa natural untuk input transaksi via Telegram.
 * Mendukung: "makan 25rb", "gaji 5jt", "+500rb freelance", "-15000 parkir",
 *            "1,5jt", "15.000", "25k", dll.
 */
import { z } from 'zod';

export const ParsedAmountSchema = z.object({
  amount: z.number().positive(),
  type: z.enum(['income', 'expense', 'unknown']),
  note: z.string(),
  rawInput: z.string(),
});

export type ParsedAmount = z.infer<typeof ParsedAmountSchema>;

/**
 * Parse string angka Indonesia ke number.
 * Contoh: "25rb" → 25000, "1,5jt" → 1500000, "15.000" → 15000
 */
export function parseAmount(raw: string): number | null {
  const s = raw.trim().toLowerCase();

  // Hapus "rp" di awal
  const noRp = s.replace(/^rp\.?\s*/i, '');

  // Tangkap angka + suffix
  const match = noRp.match(/^([\d.,]+)\s*(rb|ribu|k|jt|juta|m|miliar|b)?$/);
  if (!match) return null;

  let numStr = match[1];
  const suffix = match[2] ?? '';

  // Normalisasi: hapus titik ribuan, ubah koma desimal ke titik
  // "1.500" → "1500", "1,5" → "1.5"
  if (numStr.includes(',')) {
    // Koma sebagai desimal: "1,5" atau "1.500,50"
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else {
    // Titik sebagai pemisah ribuan: "15.000"
    numStr = numStr.replace(/\./g, '');
  }

  let num = parseFloat(numStr);
  if (isNaN(num)) return null;

  if (suffix === 'rb' || suffix === 'ribu' || suffix === 'k') num *= 1_000;
  else if (suffix === 'jt' || suffix === 'juta') num *= 1_000_000;
  else if (suffix === 'm' || suffix === 'miliar' || suffix === 'b') num *= 1_000_000_000;

  return Math.round(num);
}

/**
 * Parse pesan teks bebas menjadi transaksi.
 * Pola yang didukung:
 *   "makan siang 25rb"      → expense, note="makan siang", amount=25000
 *   "+500rb freelance"      → income, note="freelance", amount=500000
 *   "-15000 parkir"         → expense, note="parkir", amount=15000
 *   "gaji 5jt"              → income (keyword gaji), note="gaji", amount=5000000
 *   "catat keluar 50000 bensin" → expense
 */
export function parseNaturalTransaction(text: string): ParsedAmount | null {
  const s = text.trim();
  if (!s) return null;

  let type: ParsedAmount['type'] = 'unknown';
  let working = s;

  // Deteksi tanda +/-
  if (working.startsWith('+')) {
    type = 'income';
    working = working.slice(1).trim();
  } else if (working.startsWith('-')) {
    type = 'expense';
    working = working.slice(1).trim();
  }

  // Hapus prefix perintah jika ada
  working = working.replace(/^(catat|tambah|input)\s+/i, '');
  if (/^(keluar|pengeluaran|bayar|beli)\s+/i.test(working)) {
    if (type === 'unknown') type = 'expense';
    working = working.replace(/^(keluar|pengeluaran|bayar|beli)\s+/i, '');
  }
  if (/^(masuk|pemasukan|terima|dapat|gaji|income)\s+/i.test(working)) {
    if (type === 'unknown') type = 'income';
    working = working.replace(/^(masuk|pemasukan|terima|dapat|gaji|income)\s+/i, '');
  }

  // Coba pola: "<note> <amount>" atau "<amount> <note>"
  // Regex untuk angka + suffix
  const amountRegex = /(?:rp\.?\s*)?([\d.,]+\s*(?:rb|ribu|k|jt|juta|m|miliar|b)?)/i;

  // Coba note dulu, lalu amount
  const noteFirstMatch = working.match(/^(.+?)\s+((?:rp\.?\s*)?[\d.,]+\s*(?:rb|ribu|k|jt|juta|m|miliar|b)?)$/i);
  const amountFirstMatch = working.match(/^((?:rp\.?\s*)?[\d.,]+\s*(?:rb|ribu|k|jt|juta|m|miliar|b)?)\s+(.+)$/i);

  let amount: number | null = null;
  let note = '';

  if (noteFirstMatch) {
    amount = parseAmount(noteFirstMatch[2]);
    note = noteFirstMatch[1].trim();
  } else if (amountFirstMatch) {
    amount = parseAmount(amountFirstMatch[1]);
    note = amountFirstMatch[2].trim();
  } else {
    // Mungkin hanya angka tanpa note
    const onlyAmount = working.match(amountRegex);
    if (onlyAmount) {
      amount = parseAmount(onlyAmount[0]);
      note = '';
    }
  }

  if (!amount || amount <= 0) return null;

  // Deteksi type dari note jika belum ditentukan
  if (type === 'unknown') {
    const incomeKeywords = /gaji|bayaran|bonus|transfer masuk|kiriman|dapat|terima|income|masuk/i;
    if (incomeKeywords.test(note)) type = 'income';
    else type = 'expense'; // default: pengeluaran
  }

  return ParsedAmountSchema.parse({ amount, type, note: note || 'Transaksi', rawInput: text });
}
