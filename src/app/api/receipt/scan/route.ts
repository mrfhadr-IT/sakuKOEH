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

// Model Gemini aktif terbaru pada endpoint v1beta dengan urutan fallback
const GEMINI_RECEIPT_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

const RECEIPT_PROMPT = `Kamu adalah sistem OCR untuk struk belanja Indonesia. Baca struk ini dan ekstrak data berikut dalam format JSON.

Kembalikan HANYA JSON valid (tanpa markdown, tanpa kode blok), dengan struktur:
{
  "merchant": "nama toko/merchant atau null",
  "date": "YYYY-MM-DD atau null",
  "time": "HH:MM atau null",
  "items": [{"name": "nama item", "qty": 1, "price": 15000}],
  "subtotal": 15000,
  "discount": 0,
  "tax": 0,
  "total": 15000,
  "paymentMethod": "TUNAI/QRIS/DEBIT/KREDIT/TRANSFER atau null"
}

Aturan:
- Semua harga dalam angka (integer), tanpa Rp atau titik
- Jika informasi tidak ada, gunakan null
- total WAJIB diisi jika terlihat di struk
- Jangan mengarang data yang tidak ada di struk`;

function formatGeminiError(status: number, errText: string): string {
  try {
    const errJson = JSON.parse(errText);
    const reason = errJson?.error?.details?.[0]?.reason;
    const message: string | undefined = errJson?.error?.message;

    if (status === 401 || reason === 'ACCESS_TOKEN_TYPE_UNSUPPORTED') {
      return (
        'GEMINI_API_KEY ditolak oleh Google (401 ACCESS_TOKEN_TYPE_UNSUPPORTED). ' +
        'Jika memakai key berawalan "AQ.", pastikan di Google Cloud Console -> Credentials ' +
        'pembatasan API memilih "Generative Language API" (bukan "Gemini API"), ' +
        'atau buat API key baru dari Google AI Studio pada project yang mengaktifkan Generative Language API.'
      );
    }
    if (status === 429) {
      return 'Kuota Gemini API sedang penuh (429). Coba lagi beberapa saat.';
    }
    return message ?? `Gemini API error (${status}).`;
  } catch {
    return `Gemini API error (${status}).`;
  }
}

async function callGeminiVision(
  model: string,
  apiKey: string,
  safeMimeType: string,
  cleanBase64: string
) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Header x-goog-api-key direkomendasikan untuk key AIza... maupun AQ....
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: RECEIPT_PROMPT },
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
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(30_000),
  });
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

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1]
      : imageBase64;

    if (!cleanBase64 || cleanBase64.length < 100) {
      return NextResponse.json({ error: 'Data gambar tidak valid.' }, { status: 400 });
    }

    const safeMimeType = (mimeType ?? 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    // ── Simulation mode (no key) ──────────────────────────────────────────────
    if (!geminiKey) {
      const empty: ParsedReceipt = {
        merchant: null, date: null, time: null, items: [],
        subtotal: null, discount: null, tax: null, total: null,
        paymentMethod: null, rawText: '',
      };
      return NextResponse.json({
        success: true,
        simulated: true,
        message: 'GEMINI_API_KEY belum diset.',
        receipt: empty,
      });
    }

    // ── Gemini Vision API (model terbaru + fallback) ──────────────────────────
    let geminiRes: Response | null = null;
    let lastErrStatus = 502;
    let lastErrText = '';
    let usedModel: string = GEMINI_RECEIPT_MODELS[0];

    for (const model of GEMINI_RECEIPT_MODELS) {
      usedModel = model;
      const attempt = await callGeminiVision(model, geminiKey, safeMimeType, cleanBase64);
      if (attempt.ok) {
        geminiRes = attempt;
        break;
      }

      lastErrStatus = attempt.status;
      lastErrText = await attempt.text();
      console.error(`Gemini API error [${model}]:`, attempt.status, lastErrText);

      // Jika auth/key error (401/403), tidak perlu coba model lain
      if (attempt.status === 401 || attempt.status === 403) {
        break;
      }
      // Untuk 404 (model pensiun) atau 429/503, lanjut ke model fallback berikutnya
    }

    if (!geminiRes || !geminiRes.ok) {
      return NextResponse.json(
        { error: formatGeminiError(lastErrStatus, lastErrText) },
        { status: lastErrStatus === 401 || lastErrStatus === 403 ? lastErrStatus : 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawResponse: string =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

    if (!rawResponse) {
      return NextResponse.json({
        success: false,
        error: 'Gemini tidak menghasilkan respons. Coba foto yang lebih jelas.',
      }, { status: 422 });
    }

    let parsed: Omit<ParsedReceipt, 'rawText'>;
    try {
      const cleaned = rawResponse
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/gi, '')
        .trim();

      const jsonStart = cleaned.indexOf('{');
      const jsonEnd = cleaned.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) throw new Error('No JSON found');

      parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
    } catch (e) {
      console.error('Failed to parse Gemini response:', rawResponse, e);
      return NextResponse.json({
        success: false,
        error: 'Gagal membaca hasil AI. Pastikan struk terlihat jelas dan coba lagi.',
      }, { status: 422 });
    }

    const receipt: ParsedReceipt = {
      merchant: typeof parsed.merchant === 'string' ? parsed.merchant : null,
      date: typeof parsed.date === 'string' ? parsed.date : null,
      time: typeof parsed.time === 'string' ? parsed.time : null,
      items: Array.isArray(parsed.items)
        ? parsed.items
            .filter((it) => it && typeof it.name === 'string')
            .map((it) => ({
              name: String(it.name),
              qty: Number(it.qty) || 1,
              price: Number(it.price) || 0,
            }))
        : [],
      subtotal: parsed.subtotal != null ? Number(parsed.subtotal) : null,
      discount: parsed.discount != null ? Number(parsed.discount) : null,
      tax: parsed.tax != null ? Number(parsed.tax) : null,
      total: parsed.total != null ? Number(parsed.total) : null,
      paymentMethod: typeof parsed.paymentMethod === 'string' ? parsed.paymentMethod : null,
      rawText: rawResponse,
    };

    return NextResponse.json({ success: true, model: usedModel, receipt });
  } catch (err) {
    console.error('Receipt scan error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses struk. Coba lagi.' },
      { status: 500 }
    );
  }
}
