import { NextResponse } from 'next/server';
import type { AppCategory } from '@/types/database';
import { callGemini, GEMINI_PRIMARY_MODEL } from '@/lib/geminiClient';

const GEMINI_CHAT_MODELS = [GEMINI_PRIMARY_MODEL, 'gemini-2.5-flash'] as const;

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
 * Asisten AI sakuKOEH berbasis Gemini 3.8 Flash (Interactions API + generateContent fallback).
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
      const attempt = await callGemini({
        apiKey: geminiKey,
        model,
        input: message,
        systemInstruction: systemPrompt,
        temperature: 0.4,
        maxOutputTokens: 512,
        timeoutMs: 15_000,
      });

      if (attempt.ok && attempt.text) {
        return NextResponse.json({
          reply: attempt.text,
          model: attempt.model,
          endpoint: attempt.endpoint,
          fallback: false,
        });
      }

      if (attempt.status === 401 || attempt.status === 403) {
        console.warn(
          `[ai/chat] Gemini auth error (${attempt.status}):`,
          attempt.errorText.slice(0, 200)
        );
        return NextResponse.json({ fallback: true, status: attempt.status });
      }
    }

    return NextResponse.json({ fallback: true });
  } catch (err) {
    console.warn('[ai/chat] error:', err);
    return NextResponse.json({ fallback: true });
  }
}
