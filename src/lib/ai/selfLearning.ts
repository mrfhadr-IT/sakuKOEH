import type { AppCategory } from '@/types/database';

export interface LearnedQA {
  id: string;
  sampleQuery: string;
  normalizedQuery: string;
  tokens: string[];
  reply: string;
  mode: AppCategory | 'all';
  source: 'gemini' | 'user_taught';
  hitCount: number;
  positiveVotes: number;
  negativeVotes: number;
  updatedAt: number;
}

export interface LearnedCategoryRule {
  keyword: string;
  categoryId: string;
  type: 'in' | 'out';
  mode: AppCategory;
  count: number;
  updatedAt: number;
}

export type ParsedTeaching =
  | {
      kind: 'qa';
      trigger: string;
      answer: string;
    }
  | {
      kind: 'category';
      keyword: string;
      categoryHint: string;
    };

export type AiActionDirective =
  | { type: 'navigate'; path: string }
  | { type: 'switch_mode'; mode: AppCategory }
  | { type: 'record_tx'; txType: 'in' | 'out'; name: string; amount: number; categoryId?: string }
  | { type: 'open_scanner' };

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'buat', 'pada', 'dengan', 'atau',
  'ini', 'itu', 'adalah', 'iya', 'ya', 'ga', 'gak', 'nggak', 'tidak', 'bukan',
  'tolong', 'dong', 'kak', 'min', 'ai', 'bot', 'dong', 'coba', 'bisa', 'mau',
  'aku', 'saya', 'gue', 'gw', 'kamu', 'anda', 'kita', 'nya', 'kah', 'apa',
  'bagaimana', 'gimana', 'kenapa', 'mengapa', 'siapa', 'kapan', 'dimana', 'cara',
]);

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeIndonesian(text: string): string[] {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  const rawTokens = normalized.split(' ').filter((t) => t.length > 1);
  const meaningful = rawTokens.filter((t) => !STOPWORDS.has(t));
  return Array.from(new Set(meaningful.length > 0 ? meaningful : rawTokens));
}

/**
 * Hitung kemiripan semantik sederhana berbasis token overlap (Jaccard + substring boost).
 */
export function computeSimilarity(queryA: string, queryB: string, precomputedTokensB?: string[]): number {
  const normA = normalizeText(queryA);
  const normB = normalizeText(queryB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokensA = tokenizeIndonesian(normA);
  const tokensB = precomputedTokensB && precomputedTokensB.length > 0
    ? precomputedTokensB
    : tokenizeIndonesian(normB);

  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setB = new Set(tokensB);
  let overlap = 0;
  for (const t of tokensA) {
    if (setB.has(t)) {
      overlap += 1;
    } else {
      // Partial stem match untuk kata >= 4 huruf (mis. "nabung" <-> "menabung")
      for (const b of tokensB) {
        if (t.length >= 4 && b.length >= 4 && (t.includes(b) || b.includes(t))) {
          overlap += 0.6;
          break;
        }
      }
    }
  }

  const unionSize = new Set([...tokensA, ...tokensB]).size;
  const jaccard = unionSize > 0 ? overlap / unionSize : 0;
  const coverage = overlap / Math.min(tokensA.length, tokensB.length);
  return Math.min(1, jaccard * 0.65 + coverage * 0.35);
}

export interface LearnedMatchResult {
  entry: LearnedQA;
  score: number;
}

/**
 * Cari jawaban/pola terbaik yang pernah dipelajari AI dari permintaan pengguna sebelumnya.
 */
export function findBestLearnedMatch(
  query: string,
  entries: LearnedQA[],
  mode: AppCategory,
  minScore = 0.58
): LearnedMatchResult | null {
  if (!query.trim() || entries.length === 0) return null;

  let best: LearnedMatchResult | null = null;

  for (const entry of entries) {
    // Abaikan jawaban yang terlalu banyak feedback negatif
    if (entry.negativeVotes - entry.positiveVotes >= 2) continue;

    let score = computeSimilarity(query, entry.sampleQuery, entry.tokens);
    if (score < minScore) continue;

    // Prioritaskan pola yang diajari langsung oleh user dan sesuai mode aktif
    if (entry.mode === mode) score += 0.05;
    if (entry.source === 'user_taught') score += 0.08;
    if (entry.positiveVotes > 0) score += Math.min(0.06, entry.positiveVotes * 0.015);

    if (!best || score > best.score) {
      best = { entry, score: Math.min(1, score) };
    }
  }

  return best;
}

/**
 * Cari top-N pengetahuan yang relevan untuk dijadikan konteks tambahan bagi Gemini.
 */
export function findRelevantKnowledge(
  query: string,
  entries: LearnedQA[],
  mode: AppCategory,
  limit = 3
): LearnedQA[] {
  const scored: LearnedMatchResult[] = [];
  for (const entry of entries) {
    if (entry.negativeVotes - entry.positiveVotes >= 2) continue;
    const score = computeSimilarity(query, entry.sampleQuery, entry.tokens);
    if (score >= 0.28) {
      const modeBonus = entry.mode === mode ? 0.05 : 0;
      const taughtBonus = entry.source === 'user_taught' ? 0.08 : 0;
      scored.push({ entry, score: score + modeBonus + taughtBonus });
    }
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.entry);
}

/**
 * Guard privasi: pertanyaan saldo/transaksi pribadi tidak boleh disimpan ke basis pengetahuan bersama.
 */
export function isPersonalQuery(query: string): boolean {
  const lower = query.toLowerCase();
  return /\b(saldo|uangku|uang saya|pengeluaranku|pemasukanku|transaksiku|tabunganku|utangku|cicilanku|cek uang|ringkas|laporan saya)\b/.test(
    lower
  );
}

/**
 * Deteksi apakah pengguna sedang mengajari AI aturan/jawaban baru lewat chat.
 * Contoh:
 * - "ajari: kalau ditanya biaya admin jawab gratis untuk pelajar"
 * - "kalau aku bilang ngopi jawab catat ke hiburan"
 * - "ingat: kopi = hiburan"
 * - "biasakan bensin masuk kategori transport"
 */
export function parseTeachingInstruction(rawText: string): ParsedTeaching | null {
  const text = rawText.trim();
  if (!text) return null;

  // Pola kategori: "biasakan <kata> masuk kategori <kat>" atau "kalau catat <kata> masuk <kat>"
  const catMatch = text.match(
    /^(?:biasakan|ajari|ingat)?\s*:?\s*(?:kalau|jika)?\s*(?:aku\s+)?(?:catat|tulis|ketik|bilang)?\s*["']?(.+?)["']?\s+(?:itu\s+|masuk\s+(?:ke\s+)?(?:kategori\s+)?|=\s*kategori\s+)["']?([^"'\n]+?)["']?$/i
  );
  if (catMatch && /\b(kategori|masuk)\b/i.test(text)) {
    const keyword = normalizeText(catMatch[1]);
    const categoryHint = normalizeText(catMatch[2]);
    if (keyword.length >= 2 && categoryHint.length >= 2) {
      return { kind: 'category', keyword, categoryHint };
    }
  }

  // Pola Q&A eksplisit: "ajari: <trigger> => <answer>" atau "ajari: kalau ditanya <trigger> jawab <answer>"
  const qaExplicit = text.match(
    /^(?:ajari|ajarkan|ingat|pelajari)\s*:?\s*(?:kalau\s+(?:aku\s+)?(?:tanya|ditanya|bilang|ketik)\s+)?["']?(.+?)["']?\s*(?:=>|->|=|\bjawabannya\b|\bjawab\b|\bartinya\b)\s*["']?(.+?)["']?$/i
  );
  if (qaExplicit) {
    const trigger = qaExplicit[1].trim();
    const answer = qaExplicit[2].trim();
    if (trigger.length >= 2 && answer.length >= 2) {
      return { kind: 'qa', trigger, answer };
    }
  }

  // Pola natural: "kalau aku tanya/bilang X, jawab Y"
  const qaNatural = text.match(
    /^(?:kalau|jika)\s+(?:aku|saya|user|pengguna)\s+(?:tanya|bertanya|bilang|ketik|minta)\s+["']?(.+?)["']?\s*,?\s*(?:jawab(?:nya)?|balas(?:nya)?|maksudnya)\s+["']?(.+?)["']?$/i
  );
  if (qaNatural) {
    const trigger = qaNatural[1].trim();
    const answer = qaNatural[2].trim();
    if (trigger.length >= 2 && answer.length >= 2) {
      return { kind: 'qa', trigger, answer };
    }
  }

  return null;
}

/**
 * Cocokkan deskripsi transaksi dengan aturan kategori yang pernah dipelajari dari user.
 */
export function matchLearnedCategory(
  description: string,
  rules: LearnedCategoryRule[],
  mode: AppCategory,
  type: 'in' | 'out'
): string | null {
  const normDesc = normalizeText(description);
  if (!normDesc || rules.length === 0) return null;

  const matched = rules
    .filter((r) => r.mode === mode && r.type === type && normDesc.includes(r.keyword))
    .sort((a, b) => b.count - a.count || b.keyword.length - a.keyword.length);

  return matched[0]?.categoryId ?? null;
}

/**
 * Ekstrak directive `[ACTION:{...}]` dari balasan Gemini (jika ada) dan bersihkan teks untuk user.
 */
export function parseAiStructuredReply(rawReply: string): {
  cleanReply: string;
  action: AiActionDirective | null;
} {
  const match = rawReply.match(/\[ACTION:(\{[\s\S]*?\})\]\s*$/);
  if (!match) {
    return { cleanReply: rawReply.trim(), action: null };
  }

  const cleanReply = rawReply.replace(match[0], '').trim();
  try {
    const parsed = JSON.parse(match[1]) as Record<string, unknown>;
    if (parsed.type === 'navigate' && typeof parsed.path === 'string' && parsed.path.startsWith('/')) {
      return { cleanReply, action: { type: 'navigate', path: parsed.path } };
    }
    if (
      parsed.type === 'switch_mode' &&
      (parsed.mode === 'pelajar' || parsed.mode === 'umkm' || parsed.mode === 'keluarga')
    ) {
      return { cleanReply, action: { type: 'switch_mode', mode: parsed.mode } };
    }
    if (
      parsed.type === 'record_tx' &&
      (parsed.txType === 'in' || parsed.txType === 'out') &&
      typeof parsed.name === 'string' &&
      typeof parsed.amount === 'number' &&
      parsed.amount > 0
    ) {
      return {
        cleanReply,
        action: {
          type: 'record_tx',
          txType: parsed.txType,
          name: parsed.name,
          amount: Math.round(parsed.amount),
          categoryId: typeof parsed.categoryId === 'string' ? parsed.categoryId : undefined,
        },
      };
    }
    if (parsed.type === 'open_scanner') {
      return { cleanReply, action: { type: 'open_scanner' } };
    }
  } catch {
    // Abaikan jika JSON action tidak valid
  }

  return { cleanReply: cleanReply || rawReply.trim(), action: null };
}
