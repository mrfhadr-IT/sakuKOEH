import { NextResponse } from 'next/server';
import type { AppCategory } from '@/types/database';
import { callGemini, GEMINI_DEFAULT_MODELS } from '@/lib/geminiClient';
import {
  listLearnedKnowledge,
  logUnansweredRequest,
  upsertLearnedKnowledge,
} from '@/lib/ai/knowledgeStore';
import {
  findBestLearnedMatch,
  findRelevantKnowledge,
  isPersonalQuery,
  parseAiStructuredReply,
} from '@/lib/ai/selfLearning';

export const maxDuration = 60;

const GEMINI_CHAT_MODELS = GEMINI_DEFAULT_MODELS;

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  activeMode?: AppCategory;
  financialSummary?: {
    totalIn?: number;
    totalOut?: number;
    balance?: number;
    txCount?: number;
  };
  history?: ChatHistoryTurn[];
  learnedHints?: Array<{ query: string; reply: string }>;
}

/**
 * POST /api/ai/chat
 * Asisten AI sakuKOEH dengan kemampuan self-learning:
 * 1. Memeriksa memori pengetahuan yang sudah dipelajari (`aiKnowledgeBase`)
 * 2. Mengirim konteks percakapan & pengetahuan relevan ke Gemini (`gemini-3.5-flash-lite` / `3.8-flash`)
 * 3. Mengekstrak aksi aplikasi (`[ACTION:{...}]`) untuk permintaan gaya baru
 * 4. Menyimpan otomatis jawaban pertanyaan umum baru ke basis pengetahuan AI
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ChatRequestBody;
    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json({ error: 'Pesan wajib diisi.' }, { status: 400 });
    }

    const mode = body.activeMode ?? 'pelajar';
    const knowledge = await listLearnedKnowledge(60);

    // Jika ada jawaban yang pernah diajari langsung oleh user dengan tingkat kecocokan tinggi, pakai langsung
    const directTaught = findBestLearnedMatch(
      message,
      knowledge.filter((k) => k.source === 'user_taught'),
      mode,
      0.8
    );
    if (directTaught && !isPersonalQuery(message)) {
      return NextResponse.json({
        reply: directTaught.entry.reply,
        learnedId: directTaught.entry.id,
        fromLearnedMemory: true,
        learnedNew: false,
        fallback: false,
      });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      const cachedMatch = findBestLearnedMatch(message, knowledge, mode, 0.58);
      if (cachedMatch) {
        return NextResponse.json({
          reply: cachedMatch.entry.reply,
          learnedId: cachedMatch.entry.id,
          fromLearnedMemory: true,
          learnedNew: false,
          fallback: false,
        });
      }
      return NextResponse.json({ fallback: true, reason: 'GEMINI_API_KEY not set' });
    }

    const summary = body.financialSummary;
    const summaryText = summary
      ? `Ringkasan akun user saat ini (mode ${mode.toUpperCase()}): Pemasukan Rp${Math.round(summary.totalIn ?? 0).toLocaleString('id-ID')}, Pengeluaran Rp${Math.round(summary.totalOut ?? 0).toLocaleString('id-ID')}, Saldo Rp${Math.round(summary.balance ?? 0).toLocaleString('id-ID')} (${summary.txCount ?? 0} transaksi).`
      : `Mode aktif user: ${mode.toUpperCase()}.`;

    // Gabungkan pengetahuan relevan dari database + hints lokal user
    const relevantServer = findRelevantKnowledge(message, knowledge, mode, 3);
    const relevantTextParts = [
      ...relevantServer.map((k) => `- Q: "${k.sampleQuery}" => A: "${k.reply}"`),
      ...(Array.isArray(body.learnedHints)
        ? body.learnedHints.slice(0, 3).map((h) => `- Q: "${h.query}" => A: "${h.reply}"`)
        : []),
    ];

    const knowledgeBlock =
      relevantTextParts.length > 0
        ? `\nPengetahuan yang sudah dipelajari dari permintaan sebelumnya (prioritaskan konsistensi jika relevan):\n${relevantTextParts.join('\n')}`
        : '';

    const systemPrompt = [
      'Kamu adalah Asisten AI sakuKOEH berbahasa Indonesia yang ramah, adaptif, cerdas, dan serbaguna.',
      'Kamu bisa menjawab SEMUA jenis pertanyaan — keuangan, pengetahuan umum, sains, teknologi, sejarah, budaya, hiburan, rekomendasi, dll.',
      summaryText + knowledgeBlock,
      'Aturan:',
      '- Jawab singkat, jelas, dan natural layaknya asisten pintar yang membantu.',
      '- Untuk pertanyaan umum (non-keuangan), jawab langsung tanpa memaksakan konteks keuangan.',
      '- Untuk pertanyaan keuangan, berikan jawaban yang relevan dengan data user.',
      '- Jangan mengarang angka transaksi milik user selain yang diberikan di konteks.',
      '- Untuk topik investasi, sertakan pengingat risiko dan jangan menjanjikan keuntungan pasti.',
      '- Jika user meminta aksi di aplikasi dengan kalimat baru, akhiri balasan dengan TEPAT SATU baris JSON aksi berikut (hanya jika benar-benar aksi):',
      '  * Buka halaman: [ACTION:{"type":"navigate","path":"/budget"}] (pilihan path: /dashboard/pelajar, /dashboard/umkm, /dashboard/keluarga, /transaksi, /budget, /tabungan, /laporan, /literasi, /pengaturan)',
      '  * Ganti mode: [ACTION:{"type":"switch_mode","mode":"umkm"}] (mode: pelajar | umkm | keluarga)',
      '  * Catat transaksi baru: [ACTION:{"type":"record_tx","txType":"out","name":"Nama","amount":25000}]',
      '  * Scan struk: [ACTION:{"type":"open_scanner"}]',
    ].join('\n');

    const historyTurns = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const promptWithHistory =
      historyTurns.length > 0
        ? `Riwayat singkat percakapan:\n${historyTurns
            .map((t) => `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`)
            .join('\n')}\n\nPertanyaan/permintaan terbaru User:\n${message}`
        : message;

    for (const model of GEMINI_CHAT_MODELS) {
      const attempt = await callGemini({
        apiKey: geminiKey,
        model,
        input: promptWithHistory,
        systemInstruction: systemPrompt,
        maxOutputTokens: 1024,
        timeoutMs: 10_000,
      });

      if (attempt.ok && attempt.text) {
        const { cleanReply, action } = parseAiStructuredReply(attempt.text);
        let learnedNew = false;
        let learnedId: string | undefined;

        // Belajar otomatis dari pertanyaan umum/baru yang berhasil dijawab
        if (cleanReply && !action && !isPersonalQuery(message) && message.length >= 5) {
          const saved = await upsertLearnedKnowledge({
            query: message,
            reply: cleanReply,
            mode,
            source: 'gemini',
          });
          learnedNew = saved.isNew;
          learnedId = saved.entry.id;
        }

        return NextResponse.json({
          reply: cleanReply,
          action,
          learnedNew,
          learnedId,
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
        break;
      }
    }

    // Jika Gemini gagal/auth error, coba jawab dari memori yang pernah dipelajari AI
    const fallbackLearned = findBestLearnedMatch(message, knowledge, mode, 0.56);
    if (fallbackLearned) {
      return NextResponse.json({
        reply: fallbackLearned.entry.reply,
        learnedId: fallbackLearned.entry.id,
        fromLearnedMemory: true,
        learnedNew: false,
        fallback: false,
      });
    }

    if (!isPersonalQuery(message)) {
      await logUnansweredRequest(message, mode);
    }
    return NextResponse.json({ fallback: true });
  } catch (err) {
    console.warn('[ai/chat] error:', err);
    return NextResponse.json({ fallback: true });
  }
}
