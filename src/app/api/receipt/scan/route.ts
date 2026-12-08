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

// ─── Constants & Helpers ──────────────────────────────────────────────────────

const DEFAULT_MIME_TYPE = 'image/jpeg';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_BASE64_LENGTH = 20 * 1024 * 1024; // ~15 MB binary

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/x-png': 'image/png',
  'image/heic-sequence': 'image/heic',
  'image/heif-sequence': 'image/heif',
};

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/** Return normalized MIME type if supported, otherwise null. */
function parseSupportedMimeType(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (!base) return null;
  const normalized = MIME_ALIASES[base] ?? base;
  return SUPPORTED_IMAGE_MIME_TYPES.has(normalized) ? normalized : null;
}

function isGenericOrEmptyMime(rawMime: unknown): boolean {
  if (typeof rawMime !== 'string') return true;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  return !base || base === 'application/octet-stream';
}

type ParseImageResult =
  | { ok: true; cleanBase64: string; safeMimeType: string }
  | { ok: false; error: string; status: number };

/** Extract clean base64 image data and validated MIME type from plain or data-URI input. */
function parseImageInput(imageBase64: string, mimeType?: unknown): ParseImageResult {
  const trimmed = imageBase64.trim();
  const dataUriMatch = trimmed.match(/^data:([^;,]+)?(?:;[^,]*)?,([\s\S]*)$/i);

  const extractedMime = dataUriMatch?.[1];
  const rawPayload = dataUriMatch ? dataUriMatch[2] : trimmed;

  // Normalize whitespace and URL-safe base64 characters if present
  let cleanBase64 = rawPayload.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const remainder = cleanBase64.length % 4;
  if (remainder === 2) cleanBase64 += '==';
  else if (remainder === 3) cleanBase64 += '=';

  if (
    !cleanBase64 ||
    cleanBase64.length < 32 ||
    cleanBase64.length % 4 === 1 ||
    !BASE64_PATTERN.test(cleanBase64)
  ) {
    return { ok: false, error: 'Data gambar base64 tidak valid.', status: 400 };
  }

  if (cleanBase64.length > MAX_BASE64_LENGTH) {
    return {
      ok: false,
      error: 'Ukuran gambar terlalu besar. Gunakan foto maksimal 10 MB.',
      status: 413,
    };
  }

  const parsedClientMime = parseSupportedMimeType(mimeType);
  const parsedUriMime = parseSupportedMimeType(extractedMime);

  if (
    (!isGenericOrEmptyMime(mimeType) && !parsedClientMime && !parsedUriMime) ||
    (!isGenericOrEmptyMime(extractedMime) && !parsedUriMime)
  ) {
    return {
      ok: false,
      error: 'Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau HEIC/HEIF.',
      status: 400,
    };
  }

  const safeMimeType = parsedClientMime ?? parsedUriMime ?? DEFAULT_MIME_TYPE;

  return { ok: true, cleanBase64, safeMimeType };
}

/** Normalize an unknown string field, rejecting empty or literal "null"/"undefined" strings. */
function toNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'n/a') return null;
  return trimmed;
}

/** Convert an unknown numeric field (including formatted Rupiah strings) into a finite number or null. */
function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/^rp\.?\s*/i, '').replace(/\s+/g, '');
    if (!cleaned || cleaned.toLowerCase() === 'null') return null;

    // Handle Indonesian thousand-separated format like "15.000" or "1.250.000"
    if (/^-?\d{1,3}(?:\.\d{3})+$/.test(cleaned)) {
      const n = Number(cleaned.replace(/\./g, ''));
      return Number.isFinite(n) ? n : null;
    }
    // Handle comma thousand-separated format like "15,000"
    if (/^-?\d{1,3}(?:,\d{3})+$/.test(cleaned)) {
      const n = Number(cleaned.replace(/,/g, ''));
      return Number.isFinite(n) ? n : null;
    }

    const num = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/** Normalize receipt date into YYYY-MM-DD when possible. */
function normalizeReceiptDate(value: unknown): string | null {
  const str = toNullableString(value);
  if (!str) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}

/** Normalize receipt time into HH:MM when possible. */
function normalizeReceiptTime(value: unknown): string | null {
  const str = toNullableString(value);
  if (!str) return null;

  const match = str.match(/^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Parse JSON from Gemini response text, handling optional markdown code fences. */
function parseGeminiReceiptJson(rawResponse: string): Record<string, unknown> {
  const trimmed = rawResponse.trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const cleaned = trimmed
      .replace(/```(?:json)?\s*/gi, '')
      .replace(/```/g, '')
      .trim();

    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd <= jsonStart) {
      throw new Error('Respons AI tidak mengandung objek JSON.');
    }

    parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Format JSON respons AI tidak valid.');
  }

  return parsed as Record<string, unknown>;
}

function buildReceiptFromParsed(
  parsed: Record<string, unknown>,
  rawResponse: string
): ParsedReceipt {
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

  const items: ReceiptItem[] = rawItems
    .filter(
      (it): it is Record<string, unknown> =>
        Boolean(it) && typeof it === 'object' && typeof (it as Record<string, unknown>).name === 'string'
    )
    .map((it) => {
      const qty = toNullableNumber(it.qty);
      const price = toNullableNumber(it.price);
      return {
        name: String(it.name).trim(),
        qty: qty !== null && qty > 0 ? qty : 1,
        price: price !== null && price >= 0 ? price : 0,
      };
    })
    .filter((it) => it.name.length > 0);

  return {
    merchant: toNullableString(parsed.merchant),
    date: normalizeReceiptDate(parsed.date),
    time: normalizeReceiptTime(parsed.time),
    items,
    subtotal: toNullableNumber(parsed.subtotal),
    discount: toNullableNumber(parsed.discount),
    tax: toNullableNumber(parsed.tax),
    total: toNullableNumber(parsed.total),
    paymentMethod: toNullableString(parsed.paymentMethod),
    rawText: rawResponse,
  };
}

function mapGeminiHttpError(status: number, apiMessage?: string): string {
  if (status === 401 || status === 403) {
    return 'Kunci API Gemini tidak valid atau tidak memiliki izin akses.';
  }
  if (status === 429) {
    return 'Batas kuota layanan AI sementara tercapai. Coba lagi beberapa saat.';
  }
  if (status === 400) {
    return apiMessage
      ? `Gambar atau permintaan tidak dapat diproses AI: ${apiMessage}`
      : 'Gambar struk tidak dapat diproses AI. Gunakan foto JPG, PNG, WEBP, atau HEIC/HEIF yang jelas.';
  }
  if (status >= 500) {
    return 'Server Gemini AI sedang mengalami gangguan. Silakan coba lagi sebentar lagi.';
  }
  return apiMessage ?? `Gemini API error (${status}).`;
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
        { status: 400 }
      );
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Format body permintaan tidak valid.' },
        { status: 400 }
      );
    }

    const { imageBase64, mimeType } = body as {
      imageBase64?: unknown;
      mimeType?: unknown;
    };

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      return NextResponse.json(
        { success: false, error: 'imageBase64 wajib diisi.' },
        { status: 400 }
      );
    }

    const imagePayload = parseImageInput(imageBase64, mimeType);
    if (!imagePayload.ok) {
      return NextResponse.json(
        { success: false, error: imagePayload.error },
        { status: imagePayload.status }
      );
    }

    const { cleanBase64, safeMimeType } = imagePayload;
    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    // ── Simulation mode (no key) ──────────────────────────────────────────────
    if (!geminiKey) {
      const empty: ParsedReceipt = {
        merchant: null,
        date: null,
        time: null,
        items: [],
        subtotal: null,
        discount: null,
        tax: null,
        total: null,
        paymentMethod: null,
        rawText: '',
      };
      return NextResponse.json({
        success: true,
        simulated: true,
        message: 'GEMINI_API_KEY belum diset.',
        receipt: empty,
      });
    }

    // ── Gemini Vision API ─────────────────────────────────────────────────────
    const geminiModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;

    const prompt = `Kamu adalah sistem OCR untuk struk belanja dan nota pembayaran Indonesia. Baca gambar struk/nota ini dan ekstrak data berikut dalam format JSON.

Kembalikan HANYA JSON valid (tanpa markdown, tanpa kode blok), dengan struktur:
{
  "merchant": "nama toko/merchant atau null",
  "date": "YYYY-MM-DD atau null",
  "time": "HH:MM atau null",
  "items": [{"name": "nama item", "qty": 1, "price": 15000}],
  "subtotal": 15000 atau null,
  "discount": 0 atau null,
  "tax": 0 atau null,
  "total": 15000,
  "paymentMethod": "TUNAI/QRIS/DEBIT/KREDIT/TRANSFER atau null"
}

Aturan:
- Semua harga dalam angka (integer), tanpa Rp atau titik
- Jika informasi tidak ada atau gambar bukan struk, gunakan null (dan items: [])
- total WAJIB diisi jika terlihat di struk
- Jangan mengarang data yang tidak ada di struk`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: safeMimeType,
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('Gemini API error:', geminiRes.status, errText);
      let apiMsg: string | undefined;
      try {
        const errJson = JSON.parse(errText) as { error?: { message?: string } };
        apiMsg = errJson?.error?.message;
      } catch {
        // ignore non-JSON error body
      }
      return NextResponse.json(
        { success: false, error: mapGeminiHttpError(geminiRes.status, apiMsg) },
        { status: 502 }
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
    };

    const candidate = geminiJson?.candidates?.[0];
    const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
    const rawResponse = parts
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();

    if (!rawResponse) {
      const finishReason = candidate?.finishReason;
      const reasonMsg =
        finishReason === 'SAFETY'
          ? ' (konten terblokir filter keamanan)'
          : finishReason && finishReason !== 'STOP'
          ? ` (${finishReason})`
          : '';
      return NextResponse.json(
        {
          success: false,
          error: `Gemini tidak menghasilkan respons${reasonMsg}. Pastikan foto struk terlihat jelas dan coba lagi.`,
        },
        { status: 422 }
      );
    }

    // Parse JSON dari respons Gemini
    let parsed: Record<string, unknown>;
    try {
      parsed = parseGeminiReceiptJson(rawResponse);
    } catch (e) {
      console.error('Failed to parse Gemini response:', rawResponse, e);
      return NextResponse.json(
        {
          success: false,
          error: 'Gagal membaca hasil AI menjadi JSON valid. Pastikan struk terlihat jelas dan coba lagi.',
        },
        { status: 422 }
      );
    }

    const receipt = buildReceiptFromParsed(parsed, rawResponse);

    return NextResponse.json({ success: true, receipt });
  } catch (err) {
    console.error('Receipt scan error:', err);
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      return NextResponse.json(
        { success: false, error: 'Permintaan scan struk ke AI melebihi batas waktu. Coba lagi.' },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan saat memproses struk. Coba lagi.' },
      { status: 500 }
    );
  }
}
