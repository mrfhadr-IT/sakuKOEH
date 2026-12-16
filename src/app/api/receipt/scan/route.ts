import { NextResponse } from 'next/server';
import {
  callGemini,
  formatGeminiError,
  GEMINI_DEFAULT_MODELS,
} from '@/lib/geminiClient';

export const maxDuration = 60;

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

// Model Gemini aktif: gemini-3.5-flash-lite (utama) + gemini-3.8-flash (fallback) via Interactions API
const GEMINI_RECEIPT_MODELS = GEMINI_DEFAULT_MODELS;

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

// Menggunakan shared client `@/lib/geminiClient` (Interactions API + generateContent fallback)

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

    // ── Gemini Vision via Interactions API (`gemini-3.5-flash-lite`) + fallback ──
    let rawResponse = '';
    let lastErrStatus = 502;
    let lastErrText = '';
    let firstErrStatus = 0;
    let firstErrText = '';
    let usedModel: string = GEMINI_RECEIPT_MODELS[0];

    for (const model of GEMINI_RECEIPT_MODELS) {
      usedModel = model;
      const attempt = await callGemini({
        apiKey: geminiKey,
        model,
        input: [
          { type: 'text', text: RECEIPT_PROMPT },
          { type: 'image', mime_type: safeMimeType, data: cleanBase64 },
        ],
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
        timeoutMs: 12_000,
      });

      if (attempt.ok && attempt.text) {
        rawResponse = attempt.text;
        break;
      }

      if (!firstErrStatus) {
        firstErrStatus = attempt.status;
        firstErrText = attempt.errorText;
      }
      lastErrStatus = attempt.status;
      lastErrText = attempt.errorText;
      console.error(
        `Gemini API error [${model}/${attempt.endpoint}]:`,
        attempt.status,
        lastErrText
      );

      // Jika auth/key error (401/403), tidak perlu coba model lain
      if (attempt.status === 401 || attempt.status === 403) {
        break;
      }
    }

    if (!rawResponse) {
      const errStatus = firstErrStatus || lastErrStatus;
      const errText = firstErrText || lastErrText;
      const httpStatus = [401, 403, 422, 429, 504].includes(errStatus) ? errStatus : 502;
      return NextResponse.json(
        { error: formatGeminiError(errStatus, errText) },
        { status: httpStatus }
      );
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
    const detail = err instanceof Error ? err.message : '';
    console.error('Receipt scan error:', err);
    return NextResponse.json(
      {
        error: detail
          ? `Terjadi kesalahan saat memproses struk: ${detail}`
          : 'Terjadi kesalahan saat memproses struk. Coba lagi.',
      },
      { status: 500 }
    );
  }
}
