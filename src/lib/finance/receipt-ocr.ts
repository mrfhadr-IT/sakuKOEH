/**
 * Helper untuk mengekstrak informasi transaksi dari teks hasil OCR struk pembayaran / bukti transfer.
 */

export interface ParsedReceipt {
  merchant: string;
  amount: number;
  type: 'in' | 'out';
  rawText: string;
}

const TOTAL_KEYWORDS = [
  'grand total',
  'total bayar',
  'total belanja',
  'total tagihan',
  'jumlah bayar',
  'total',
  'nominal',
  'jumlah',
  'bayar',
  'subtotal',
  'tunai',
  'qris',
];

const INCOME_KEYWORDS = [
  'transfer masuk',
  'dana masuk',
  'berhasil diterima',
  'uang masuk',
  'kredit',
];

function parseIndoAmount(raw: string): number {
  // Tangani format seperti "25.000", "25,000", "25.000,00", "Rp 150.000"
  let cleaned = raw.trim().replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;

  // Jika diakhiri ,00 atau .00 (sen), buang 2 digit desimalnya
  cleaned = cleaned.replace(/[.,]00$/, '');

  // Hapus pemisah ribuan
  const digits = cleaned.replace(/[.,]/g, '');
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num) || num < 100 || num > 1_000_000_000) return 0;
  return num;
}

export function parseReceiptText(rawText: string): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const lowerAll = rawText.toLowerCase();
  const type: 'in' | 'out' = INCOME_KEYWORDS.some((kw) => lowerAll.includes(kw)) ? 'in' : 'out';

  // 1. Cari nama toko / merchant dari baris awal yang bersih
  let merchant = 'Pembayaran Struk';
  for (const line of lines.slice(0, 6)) {
    const cleanLine = line.replace(/[^a-zA-Z0-9\s&.-]/g, '').trim();
    if (cleanLine.length >= 3 && !/^\d+$/.test(cleanLine) && !/struk|receipt|tanggal|date/i.test(cleanLine)) {
      merchant = cleanLine.slice(0, 40);
      break;
    }
  }

  // Deteksi merchant populer jika muncul di teks
  const knownMerchants = [
    'Indomaret',
    'Alfamart',
    'Alfamidi',
    'Superindo',
    'ShopeePay',
    'GoPay',
    'OVO',
    'DANA',
    'QRIS',
    'Grab',
    'Gojek',
    'Pertamina',
    'PLN',
    'BCA',
    'BRI',
    'Mandiri',
    'BNI',
  ];
  for (const km of knownMerchants) {
    if (lowerAll.includes(km.toLowerCase())) {
      merchant = `Pembayaran ${km}`;
      break;
    }
  }

  // 2. Cari nominal berdasarkan baris yang mengandung kata kunci total
  let bestAmount = 0;
  for (const kw of TOTAL_KEYWORDS) {
    const matchingLine = lines.find((l) => l.toLowerCase().includes(kw));
    if (matchingLine) {
      const matches = matchingLine.match(/(?:rp\.?\s*)?[\d.,]{3,}/gi);
      if (matches) {
        for (const m of matches) {
          const val = parseIndoAmount(m);
          if (val > bestAmount) bestAmount = val;
        }
      }
      if (bestAmount > 0) break;
    }
  }

  // 3. Fallback: cari angka terbesar yang masuk akal seperti format Rp / ribuan
  if (bestAmount === 0) {
    const allMoneyMatches = rawText.match(/(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?/gi) ?? [];
    for (const m of allMoneyMatches) {
      const val = parseIndoAmount(m);
      if (val > bestAmount) bestAmount = val;
    }
  }

  return {
    merchant,
    amount: bestAmount,
    type,
    rawText,
  };
}
