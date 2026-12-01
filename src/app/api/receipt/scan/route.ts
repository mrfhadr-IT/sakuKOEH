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

    if (!cleanBase64 || cleanBase64.length < 100) {
      return NextResponse.json({ error: 'Data gambar tidak valid.' }, { status: 400 });
    }

    const safeMimeType = (mimeType ?? 'image/jpeg').split(';')[0].trim() || 'image/jpeg';

    const geminiKey = process.env.GEMINI_API_KEY;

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

    // ── Gemini Vision API (gemini-2.0-flash) ─────────────────────────────────
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${geminiKey}`;

    const prompt = `Kamu adalah sistem OCR untuk struk belanja Indonesia. Baca struk ini dan ekstrak data berikut dalam format JSON.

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
- Jika informasi tidak ada, gunakan null
- total WAJIB diisi jika terlihat di struk
- Jangan mengarang data yang tidak ada di struk`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
          maxOutputTokens: 1024,
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error('Gemini API error:', geminiRes.status, errText);
      let errMsg = `Gemini API error (${geminiRes.status}).`;
      try {
        const errJson = JSON.parse(errText);
        errMsg = errJson?.error?.message ?? errMsg;
      } catch { /* ignore */ }
      return NextResponse.json({ error: errMsg }, { status: 502 });
    }

    const geminiJson = await geminiRes.json();

    // Ambil teks respons dari Gemini
    const rawResponse: string =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

    if (!rawResponse) {
      return NextResponse.json({
        success: false,
        error: 'Gemini tidak menghasilkan respons. Coba foto yang lebih jelas.',
      }, { status: 422 });
    }

    // Parse JSON dari respons Gemini
    let parsed: Omit<ParsedReceipt, 'rawText'>;
    try {
      // Bersihkan markdown code block jika ada
      const cleaned = rawResponse
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/gi, '')
        .trim();

      const jsonStart = cleaned.indexOf('{');
      const jsonEnd = cleaned.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) throw new Error('No JSON found');

      const jsonStr = cleaned.slice(jsonStart, jsonEnd + 1);
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      console.error('Failed to parse Gemini response:', rawResponse, e);
      return NextResponse.json({
        success: false,
        error: 'Gagal membaca hasil AI. Pastikan struk terlihat jelas dan coba lagi.',
      }, { status: 422 });
    }

    // Validasi & normalisasi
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

    return NextResponse.json({ success: true, receipt });

  } catch (err) {
    console.error('Receipt scan error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses struk. Coba lagi.' },
      { status: 500 }
    );
  }
}
