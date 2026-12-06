/**
 * Parser bahasa natural untuk input transaksi via Telegram.
 * Mendukung bahasa sehari-hari Indonesia tanpa mengarang nominal atau kategori jika pesan tidak jelas:
 * - "Pengeluaran hari ini untuk makan yaitu 20k."
 * - "Beli bensin 30 ribu."
 * - "Tadi beli kopi 15rb."
 * - "Bayar listrik 150 ribu."
 * - "Beli kebutuhan kuliah 75k."
 * - "Gaji freelance 500 ribu."
 * - "Dapat uang dari orang tua 1 juta."
 * - "Pemasukan jualan 250k."
 * - "Dapat bonus 100 ribu."
 * - "1.5 jt", "1,5jt", "20.000", "20000"
 */
import { z } from 'zod';
import { classifyTransactionCategory } from '@/lib/constants/categories';
import { getJakartaDateParts } from '@/lib/finance/engine';
import type { AppCategory } from '@/types/database';

export const ParsedAmountSchema = z.object({
  amount: z.number().positive(),
  type: z.enum(['income', 'expense', 'unknown']),
  note: z.string(),
  rawInput: z.string(),
});

export type ParsedAmount = z.infer<typeof ParsedAmountSchema>;

export type TransactionParseOutcome =
  | {
      status: 'ok';
      type: 'income' | 'expense';
      amount: number;
      description: string;
      categoryId: string;
      categoryLabel: string;
      transactionDate: string;
    }
  | {
      status: 'incomplete';
      missing: 'amount' | 'description' | 'type';
      prompt: string;
      partial: {
        type?: 'income' | 'expense';
        amount?: number;
        description?: string;
        transactionDate: string;
      };
    }
  | {
      status: 'unrecognized';
    };

/**
 * Parse string angka Indonesia ke number.
 * Contoh: "25rb" → 25000, "1,5jt" → 1500000, "1.5 jt" → 1500000, "20.000" → 20000
 */
export function parseAmount(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/[.,!?]+$/, '');
  const noRp = s.replace(/^rp\.?\s*/i, '');

  const match = noRp.match(/^([\d.,]+)\s*(rb|ribu|k|jt|juta|m|miliar|b)?$/);
  if (!match) return null;

  let numStr = match[1];
  const suffix = match[2] ?? '';

  if (numStr.includes(',') && numStr.includes('.')) {
    // Format campuran mis. "1.500,50" -> hapus titik ribuan, koma jadi desimal
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else if (numStr.includes(',')) {
    // Koma selalu dianggap desimal pada input Indonesia singkat ("1,5jt", "2,5rb")
    // kecuali jika jelas pola ribuan seperti "20,000"
    if (/^\d{1,3}(,\d{3})+$/.test(numStr)) {
      numStr = numStr.replace(/,/g, '');
    } else {
      numStr = numStr.replace(',', '.');
    }
  } else if (numStr.includes('.')) {
    // Jika ada suffix (rb/jt/k) dan format 1-2 digit di belakang titik ("1.5 jt", "2.25 rb"),
    // perlakukan titik sebagai desimal; jika tepat 3 digit ("20.000", "1.500"), hapus pemisah ribuan.
    if (suffix && /^\d+\.\d{1,2}$/.test(numStr)) {
      // biarkan sebagai desimal
    } else {
      numStr = numStr.replace(/\./g, '');
    }
  }

  let num = parseFloat(numStr);
  if (isNaN(num)) return null;

  if (suffix === 'rb' || suffix === 'ribu' || suffix === 'k') num *= 1_000;
  else if (suffix === 'jt' || suffix === 'juta') num *= 1_000_000;
  else if (suffix === 'm' || suffix === 'miliar' || suffix === 'b') num *= 1_000_000_000;

  return Math.round(num);
}

function formatDateOffsetJakarta(daysOffset: number): string {
  const { dateKey } = getJakartaDateParts();
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysOffset));
  return dt.toISOString().slice(0, 10);
}

function extractDateAndClean(text: string): { transactionDate: string; cleaned: string } {
  const today = getJakartaDateParts().dateKey;
  let transactionDate = today;
  let working = text;

  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    transactionDate = isoMatch[1];
    working = working.replace(isoMatch[0], ' ');
  } else {
    const dmyMatch = working.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\b/);
    if (dmyMatch) {
      const dd = dmyMatch[1].padStart(2, '0');
      const mm = dmyMatch[2].padStart(2, '0');
      const yyyy = dmyMatch[3];
      transactionDate = `${yyyy}-${mm}-${dd}`;
      working = working.replace(dmyMatch[0], ' ');
    }
  }

  if (/\bkemarin\b/i.test(working)) {
    transactionDate = formatDateOffsetJakarta(-1);
    working = working.replace(/\bkemarin\b/gi, ' ');
  }

  working = working
    .replace(/\b(tadi pagi|tadi siang|tadi malam|tadi|barusan|baru saja|hari ini|sekarang)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { transactionDate, cleaned: working };
}

function capitalizeDescription(desc: string): string {
  const clean = desc.trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

const EXPENSE_PREFIX_RE = /^(keluar|pengeluaran|beli|bayar|jajan|belanja|ongkos)\b/i;
const INCOME_PREFIX_RE = /^(masuk|pemasukan|terima|dapat|income|pendapatan)\b/i;
const EXPENSE_HINT_RE = /\b(makan|sarapan|kopi|kafe|jajan|snack|boba|nasi|bakso|mie|ayam|soto|sate|bensin|bbm|ojol|gojek|grab|parkir|listrik|token|air|pdam|wifi|internet|kuota|pulsa|sewa|kos|spp|obat|belanja|fotokopi|print|buku|kuliah|bayar|beli|keluar|pengeluaran|ongkos|cicilan)\b/i;
const INCOME_HINT_RE = /\b(masuk|pemasukan|gaji|freelance|bonus|thr|beasiswa|kiriman|penjualan|jualan|omzet|pendapatan|terima|dapat|income|transfer masuk|cashback|refund|uang saku|orang tua|ortu)\b/i;

/**
 * Parse lengkap transaksi Telegram beserta tipe, nominal, kategori mode aktif, deskripsi, dan tanggal.
 */
export function parseTelegramTransaction(
  text: string,
  activeMode: AppCategory = 'pelajar'
): TransactionParseOutcome {
  const rawTrimmed = text.trim().replace(/[.!?,;:]+$/, '').trim();
  if (!rawTrimmed) return { status: 'unrecognized' };

  const { transactionDate, cleaned } = extractDateAndClean(rawTrimmed);
  let working = cleaned;
  let explicitType: 'income' | 'expense' | undefined;

  if (working.startsWith('+')) {
    explicitType = 'income';
    working = working.slice(1).trim();
  } else if (working.startsWith('-')) {
    explicitType = 'expense';
    working = working.slice(1).trim();
  }

  working = working.replace(/^(tolong\s+)?(catat|catatkan|tambah|input|rekap)\s+/i, '').trim();

  if (EXPENSE_PREFIX_RE.test(working)) {
    if (!explicitType) explicitType = 'expense';
    const stripped = working.replace(EXPENSE_PREFIX_RE, '').trim();
    if (stripped) working = stripped;
  } else if (INCOME_PREFIX_RE.test(working)) {
    if (!explicitType) explicitType = 'income';
    const stripped = working.replace(INCOME_PREFIX_RE, '').trim();
    if (stripped) working = stripped;
  }

  const amountToken = '(?:rp\\.?\\s*)?[\\d.,]+\\s*(?:rb|ribu|k|jt|juta|m|miliar|b)?';
  const endMatch = working.match(new RegExp(`^(.+?)\\s+(${amountToken})$`, 'i'));
  const startMatch = working.match(new RegExp(`^(${amountToken})\\s+(.+)$`, 'i'));
  const onlyAmountMatch = working.match(new RegExp(`^(${amountToken})$`, 'i'));

  let amount: number | null = null;
  let description = '';

  if (endMatch) {
    amount = parseAmount(endMatch[2]);
    description = endMatch[1].trim();
  } else if (startMatch) {
    amount = parseAmount(startMatch[1]);
    description = startMatch[2].trim();
  } else if (onlyAmountMatch) {
    amount = parseAmount(onlyAmountMatch[1]);
    description = '';
  }

  // Bersihkan kata sambung pengisi ("untuk makan yaitu" -> "makan", "uang dari orang tua" -> "orang tua" / "uang dari orang tua")
  description = description
    .replace(/^(untuk|buat|yaitu|sebesar|senilai|sejumlah|nominal)\s+/i, '')
    .replace(/\s+(yaitu|adalah|sebesar|senilai|sejumlah|nominal|seharga|harga|rp)$/i, '')
    .replace(/^uang\s+dari\s+/i, 'Kiriman ')
    .trim();

  let resolvedType: 'income' | 'expense' | undefined = explicitType;
  if (!resolvedType) {
    const hay = `${rawTrimmed} ${description}`;
    if (INCOME_HINT_RE.test(hay) && !/\b(bayar|beli|pengeluaran|keluar)\b/i.test(rawTrimmed)) {
      resolvedType = 'income';
    } else if (EXPENSE_HINT_RE.test(hay)) {
      resolvedType = 'expense';
    }
  }

  if (amount && amount > 0 && !description) {
    return {
      status: 'incomplete',
      missing: 'description',
      prompt: `Nominal Rp${amount.toLocaleString('id-ID')} ini untuk transaksi apa? (Contoh: "makan siang" atau "gaji freelance")`,
      partial: {
        type: resolvedType,
        amount,
        transactionDate,
      },
    };
  }

  if (!amount || amount <= 0) {
    if (explicitType || EXPENSE_HINT_RE.test(rawTrimmed) || INCOME_HINT_RE.test(rawTrimmed)) {
      const desc = description || working;
      return {
        status: 'incomplete',
        missing: 'amount',
        prompt: desc
          ? `Berapa nominal untuk "${desc}"? (Contoh: 20rb, 50000, atau 1,5jt)`
          : 'Berapa nominal transaksinya? (Contoh: 20rb atau 500000)',
        partial: {
          type: resolvedType,
          description: desc ? capitalizeDescription(desc) : undefined,
          transactionDate,
        },
      };
    }
    return { status: 'unrecognized' };
  }

  if (!resolvedType) {
    return {
      status: 'incomplete',
      missing: 'type',
      prompt: `Transaksi "${capitalizeDescription(description)}" sebesar Rp${amount.toLocaleString('id-ID')} ini termasuk Pemasukan atau Pengeluaran? Balas: masuk / keluar`,
      partial: {
        amount,
        description: capitalizeDescription(description),
        transactionDate,
      },
    };
  }

  const cleanDesc = capitalizeDescription(description);
  const category = classifyTransactionCategory(resolvedType, cleanDesc, activeMode);

  return {
    status: 'ok',
    type: resolvedType,
    amount,
    description: cleanDesc,
    categoryId: category.id,
    categoryLabel: category.label,
    transactionDate,
  };
}

/**
 * Wrapper kompatibel untuk pemanggil lama.
 */
export function parseNaturalTransaction(text: string): ParsedAmount | null {
  const outcome = parseTelegramTransaction(text);
  if (outcome.status !== 'ok') return null;
  return ParsedAmountSchema.parse({
    amount: outcome.amount,
    type: outcome.type,
    note: outcome.description,
    rawInput: text,
  });
}
