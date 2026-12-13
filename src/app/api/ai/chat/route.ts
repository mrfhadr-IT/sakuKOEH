import { NextResponse } from 'next/server';
import type { AppCategory } from '@/types/database';

const GEMINI_CHAT_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
] as const;

interface ChatRequestBody {
  message?: string;
  activeMode?: AppCategory;
  financialSummary?: {
    totalIn?: number;
    totalOut?: number;
    balance?: number;
    txCount?: number;
  };
}

/**
 * POST /api/ai/chat
 * Asisten AI sakuKOEH berbasis Gemini 2.5 Flash API.
 * Jika GEMINI_API_KEY belum diset atau gagal auth, mengembalikan fallback: true
 * agar UI chat tetap berjalan mulus memakai engine lokal.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ChatRequestBody;
    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json({ error: 'Pesan wajib diisi.' }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      return NextResponse.json({ fallback: true, reason: 'GEMINI_API_KEY not set' });
    }

    const mode = body.activeMode ?? 'pelajar';
    const summary = body.financialSummary;
    const summaryText = summary
      ? `Ringkasan akun user saat ini (mode ${mode.toUpperCase()}): Pemasukan Rp${Math.round(summary.totalIn ?? 0).toLocaleString('id-ID')}, Pengeluaran Rp${Math.round(summary.totalOut ?? 0).toLocaleString('id-ID')}, Saldo Rp${Math.round(summary.balance ?? 0).toLocaleString('id-ID')} (${summary.txCount ?? 0} transaksi).`
      : `Mode aktif user: ${mode.toUpperCase()}.`;

    const systemPrompt = [
      'Kamu adalah Asisten AI Keuangan sakuKOEH berbahasa Indonesia yang ramah, ringkas, dan edukatif.',
      summaryText,
      'Aturan:',
      '- Jawab singkat, jelas, maksimal 4-5 kalimat atau poin seperlunya.',
      '- Jangan mengarang angka transaksi milik user selain yang diberikan di konteks.',
      '- Untuk topik investasi, sertakan pengingat risiko dan jangan menjanjikan keuntungan pasti.',
    ].join('\n');

    for (const model of GEMINI_CHAT_MODELS) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: message }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
        }),
        signal: AbortSignal.timeout(15_000),
      });

      if (res.ok) {
        const json = await res.json();
        const reply: string = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
        if (reply) {
          return NextResponse.json({ reply, model, fallback: false });
        }
      } else if (res.status === 401 || res.status === 403) {
        const errText = await res.text().catch(() => '');
        console.warn(`[ai/chat] Gemini auth error (${res.status}):`, errText.slice(0, 200));
        return NextResponse.json({ fallback: true, status: res.status });
      }
    }

    return NextResponse.json({ fallback: true });
  } catch (err) {
    console.warn('[ai/chat] error:', err);
    return NextResponse.json({ fallback: true });
  }
}
