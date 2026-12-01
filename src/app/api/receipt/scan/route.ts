import { NextResponse } from 'next/server';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ReceiptItem {
  name: string;
  qty: number;
  price: number;
}

export interface ParsedReceipt {
  merchant: string | null;
  date: string | null;       // YYYY-MM-DD
  time: string | null;       // HH:MM
  items: ReceiptItem[];
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total: number | null;
  paymentMethod: string | null;
  rawText: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Remove thousands separators (dots) and parse Indonesian currency strings. */
function parseRupiah(raw: string): number | null {
  // Handle formats: Rp 12.500, 12.500,00, 12500
  const cleaned = raw
    .replace(/rp\.?\s*/gi, '')
    .replace(/\./g, '')      // remove thousands separator
    .replace(/,\d{0,2}$/, '') // remove decimal part (,00 or ,50)
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const MONTH_ID: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', mei: '05', may: '05',
  jun: '06', jul: '07', agu: '08', aug: '08', sep: '09', okt: '10',
  oct: '10', nov: '11', des: '12', dec: '12',
};

/** Parse various Indonesian date formats → YYYY-MM-DD. */
function parseDate(text: string): string | null {
  // dd/mm/yyyy or dd-mm-yyyy
  const slashDash = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (slashDash) {
    const [, d, m, y] = slashDash;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // dd Mon yyyy  e.g. "25 Jan 2024" or "03 Agu 2024"
  const monthName = text.match(/\b(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\b/);
  if (monthName) {
    const [, d, mon, y] = monthName;
    const m = MONTH_ID[mon.toLowerCase()];
    if (m) return `${y}-${m}-${d.padStart(2, '0')}`;
  }
  // yyyy-mm-dd (ISO already)
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return iso[0];
  return null;
}

/** Parse HH:MM or HH:MM:SS time strings. */
function parseTime(text: string): string | null {
  const m = text.match(/\b(\d{2}):(\d{2})(?::\d{2})?\b/);
  return m ? `${m[1]}:${m[2]}` : null;
}

/** Extract the total amount from OCR text using common struk patterns. */
function extractTotal(lines: string[]): number | null {
  const totalPatterns = [
    /total\s*(?:tagihan|bayar|pembayaran|akhir|belanja)?[:\s=]+([Rr][Pp]\.?\s*[\d.,]+)/i,
    /(?:grand\s*total|total\s*harga)[:\s=]+([Rr][Pp]\.?\s*[\d.,]+)/i,
    /jumlah\s*(?:yang\s*)?(?:harus\s*)?dibayar[:\s=]+([Rr][Pp]\.?\s*[\d.,]+)/i,
    /tagihan[:\s=]+([Rr][Pp]\.?\s*[\d.,]+)/i,
  ];
  for (const line of lines) {
    for (const pat of totalPatterns) {
      const m = line.match(pat);
      if (m) {
        const val = parseRupiah(m[1]);
        if (val) return val;
      }
    }
  }
  // Fallback: last big number on a line containing "total"
  for (const line of lines) {
    if (/total/i.test(line)) {
      const nums = [...line.matchAll(/[\d.]+(?:,\d{2})?/g)];
      if (nums.length) {
        const val = parseRupiah(nums[nums.length - 1][0]);
        if (val) return val;
      }
    }
  }
  return null;
}

/** Parse struk OCR text into structured receipt data. */
function parseOcrText(text: string): Omit<ParsedReceipt, 'rawText'> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // ── Merchant: usually the first non-empty, non-numeric line
  let merchant: string | null = null;
  for (const line of lines.slice(0, 6)) {
    if (/^\d/.test(line)) continue;             // skip lines starting with digits
    if (line.length < 3 || line.length > 60) continue;
    if (/^(no|bon|inv|receipt|struk|kasir|tanggal|date|jam)/i.test(line)) continue;
    merchant = line;
    break;
  }

  // ── Date & Time: scan all lines
  let date: string | null = null;
  let time: string | null = null;
  for (const line of lines) {
    if (!date) date = parseDate(line);
    if (!time) time = parseTime(line);
    if (date && time) break;
  }

  // ── Total
  const total = extractTotal(lines);

  // ── Subtotal
  let subtotal: number | null = null;
  for (const line of lines) {
    if (/sub\s*total|subtotal/i.test(line)) {
      const nums = [...line.matchAll(/[\d.]+(?:,\d{2})?/g)];
      if (nums.length) subtotal = parseRupiah(nums[nums.length - 1][0]);
    }
  }

  // ── Discount
  let discount: number | null = null;
  for (const line of lines) {
    if (/diskon|disc|discount/i.test(line)) {
      const nums = [...line.matchAll(/[\d.]+(?:,\d{2})?/g)];
      if (nums.length) discount = parseRupiah(nums[nums.length - 1][0]);
    }
  }

  // ── Tax / PPN
  let tax: number | null = null;
  for (const line of lines) {
    if (/ppn|pajak|tax|vat/i.test(line)) {
      const nums = [...line.matchAll(/[\d.]+(?:,\d{2})?/g)];
      if (nums.length) tax = parseRupiah(nums[nums.length - 1][0]);
    }
  }

  // ── Payment method
  let paymentMethod: string | null = null;
  for (const line of lines) {
    if (/tunai|cash|debit|kredit|credit|transfer|gopay|ovo|dana|qris|bca|mandiri|bri|bni/i.test(line)) {
      const m = line.match(/tunai|cash|debit|kredit|credit|transfer|gopay|ovo|dana|qris|bca|mandiri|bri|bni/i);
      if (m) { paymentMethod = m[0].toUpperCase(); break; }
    }
  }

  // ── Items: lines matching pattern  "ItemName  qty  price" or "ItemName  price"
  const items: ReceiptItem[] = [];
  const itemPattern = /^(.+?)\s{2,}(\d+)\s+([Rr][Pp]\.?\s*[\d.,]+)/;
  const itemPattern2 = /^(.+?)\s{2,}([Rr][Pp]\.?\s*[\d.,]+)/;
  const priceLinePattern = /^(.+?)\s+(\d+)\s*[xX]\s*([Rr][Pp]\.?\s*[\d.,]+)/;

  for (const line of lines) {
    // Skip lines that are summary rows
    if (/total|subtotal|diskon|pajak|ppn|tax|cash|tunai|bayar|kembalian|change|kasir/i.test(line)) continue;

    const m3 = line.match(priceLinePattern); // "Ayam Goreng 2 x Rp 15.000"
    if (m3) {
      const price = parseRupiah(m3[3]);
      if (price) {
        items.push({ name: m3[1].trim(), qty: Number(m3[2]) || 1, price });
        continue;
      }
    }
    const m1 = line.match(itemPattern);       // "Ayam Goreng   1   Rp 15.000"
    if (m1) {
      const price = parseRupiah(m1[3]);
      if (price) {
        items.push({ name: m1[1].trim(), qty: Number(m1[2]) || 1, price });
        continue;
      }
    }
    const m2 = line.match(itemPattern2);      // "Ayam Goreng   Rp 15.000"
    if (m2) {
      const price = parseRupiah(m2[2]);
      if (price && price < 10_000_000) {      // sanity cap: single item < 10 jt
        items.push({ name: m2[1].trim(), qty: 1, price });
      }
    }
  }

  return { merchant, date, time, items, subtotal, discount, tax, total, paymentMethod };
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { imageBase64, mimeType } = body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64) {
      return NextResponse.json({ error: 'imageBase64 wajib diisi.' }, { status: 400 });
    }

    // Bersihkan base64 — hapus data URI prefix jika ada
    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1]
      : imageBase64;

    // Validasi base64 string
    if (!cleanBase64 || cleanBase64.length < 100) {
      return NextResponse.json({ error: 'Data gambar tidak valid atau terlalu kecil.' }, { status: 400 });
    }

    // Normalize mimeType
    const safeMimeType = (mimeType ?? 'image/jpeg').replace(/[^a-z/]/gi, '') || 'image/jpeg';

    const visionKey = process.env.GOOGLE_VISION_API_KEY;

    // ── Simulation mode (no key) ──────────────────────────────────────────────
    if (!visionKey) {
      const empty: ParsedReceipt = {
        merchant: null, date: null, time: null, items: [],
        subtotal: null, discount: null, tax: null, total: null,
        paymentMethod: null, rawText: '',
      };
      return NextResponse.json({
        success: true,
        simulated: true,
        message: 'GOOGLE_VISION_API_KEY belum diset. Mengembalikan struktur kosong agar UI dapat ditest.',
        receipt: empty,
      });
    }

    // ── Google Cloud Vision API ───────────────────────────────────────────────
    const visionUrl = `https://vision.googleapis.com/v1/images:annotate?key=${visionKey}`;

    const visionRes = await fetch(visionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            image: { content: cleanBase64 },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 }],
            imageContext: { languageHints: ['id', 'en'] },
          },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!visionRes.ok) {
      const errText = await visionRes.text();
      console.error('Vision API error:', visionRes.status, errText);
      let errMsg = `Google Vision API error (${visionRes.status}).`;
      try {
        const errJson = JSON.parse(errText);
        errMsg = errJson?.error?.message ?? errMsg;
      } catch { /* ignore */ }
      return NextResponse.json({ error: errMsg }, { status: 502 });
    }

    const visionJson = await visionRes.json();
    const rawText: string =
      visionJson?.responses?.[0]?.fullTextAnnotation?.text ?? '';

    if (!rawText) {
      return NextResponse.json({
        success: true,
        receipt: {
          merchant: null, date: null, time: null, items: [],
          subtotal: null, discount: null, tax: null, total: null,
          paymentMethod: null, rawText: '',
        },
        message: 'Tidak ada teks yang terdeteksi pada gambar.',
      });
    }

    const parsed = parseOcrText(rawText);
    const receipt: ParsedReceipt = { ...parsed, rawText };

    return NextResponse.json({ success: true, receipt });
  } catch (err) {
    console.error('Receipt scan error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses struk. Coba lagi.' },
      { status: 500 }
    );
  }
}
