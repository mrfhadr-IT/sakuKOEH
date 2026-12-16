/**
 * Server-side store untuk basis pengetahuan self-learning Asisten AI sakuKOEH.
 * Menyimpan pola pertanyaan baru & koreksi user ke Firestore (`aiKnowledgeBase` & `aiUnansweredRequests`),
 * dengan fallback aman ke cache in-memory apabila Firestore Admin belum terkonfigurasi.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/admin';
import {
  computeSimilarity,
  normalizeText,
  tokenizeIndonesian,
  type LearnedQA,
} from './selfLearning';
import type { AppCategory } from '@/types/database';

const KNOWLEDGE_COLLECTION = 'aiKnowledgeBase';
const UNANSWERED_COLLECTION = 'aiUnansweredRequests';
const CACHE_TTL_MS = 60_000;

let cachedEntries: LearnedQA[] = [];
let cacheLoadedAt = 0;

function docIdFromNormalized(normalizedQuery: string, mode: AppCategory | 'all'): string {
  const slug = normalizedQuery
    .slice(0, 60)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  return `${mode}_${slug || 'query'}`;
}

export async function listLearnedKnowledge(limitCount = 60): Promise<LearnedQA[]> {
  const now = Date.now();
  if (now - cacheLoadedAt < CACHE_TTL_MS && cachedEntries.length > 0) {
    return cachedEntries.slice(0, limitCount);
  }

  try {
    const db = getAdminDb();
    const snap = await db
      .collection(KNOWLEDGE_COLLECTION)
      .orderBy('updatedAt', 'desc')
      .limit(limitCount)
      .get();

    const entries: LearnedQA[] = snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        sampleQuery: String(d.sampleQuery ?? ''),
        normalizedQuery: String(d.normalizedQuery ?? ''),
        tokens: Array.isArray(d.tokens) ? d.tokens.map(String) : [],
        reply: String(d.reply ?? ''),
        mode: (d.mode === 'umkm' || d.mode === 'pelajar' || d.mode === 'keluarga' ? d.mode : 'all'),
        source: d.source === 'user_taught' ? 'user_taught' : 'gemini',
        hitCount: Number(d.hitCount ?? 1),
        positiveVotes: Number(d.positiveVotes ?? 0),
        negativeVotes: Number(d.negativeVotes ?? 0),
        updatedAt: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : Date.now(),
      };
    });

    cachedEntries = entries;
    cacheLoadedAt = now;
    return entries;
  } catch {
    // Jika Firebase Admin belum diset (mis. dev lokal tanpa admin creds), tetap pakai cache in-memory
    return cachedEntries.slice(0, limitCount);
  }
}

export interface UpsertKnowledgeInput {
  query: string;
  reply: string;
  mode: AppCategory | 'all';
  source: 'gemini' | 'user_taught';
}

/**
 * Simpan atau perbarui pengetahuan baru dari pertanyaan pengguna.
 */
export async function upsertLearnedKnowledge(
  input: UpsertKnowledgeInput
): Promise<{ entry: LearnedQA; isNew: boolean }> {
  const cleanQuery = input.query.trim();
  const cleanReply = input.reply.trim();
  const normalizedQuery = normalizeText(cleanQuery);
  const tokens = tokenizeIndonesian(cleanQuery);
  const nowMs = Date.now();

  const existingList = await listLearnedKnowledge(80);
  const similar = existingList.find(
    (e) =>
      (e.mode === input.mode || e.mode === 'all' || input.mode === 'all') &&
      computeSimilarity(cleanQuery, e.sampleQuery, e.tokens) >= 0.82
  );

  const id = similar ? similar.id : docIdFromNormalized(normalizedQuery, input.mode);
  const entry: LearnedQA = similar
    ? {
        ...similar,
        reply: input.source === 'user_taught' ? cleanReply : similar.reply,
        source: input.source === 'user_taught' ? 'user_taught' : similar.source,
        hitCount: similar.hitCount + 1,
        positiveVotes: input.source === 'user_taught' ? similar.positiveVotes + 1 : similar.positiveVotes,
        updatedAt: nowMs,
      }
    : {
        id,
        sampleQuery: cleanQuery,
        normalizedQuery,
        tokens,
        reply: cleanReply,
        mode: input.mode,
        source: input.source,
        hitCount: 1,
        positiveVotes: input.source === 'user_taught' ? 1 : 0,
        negativeVotes: 0,
        updatedAt: nowMs,
      };

  // Update cache in-memory
  cachedEntries = [entry, ...cachedEntries.filter((e) => e.id !== entry.id)].slice(0, 100);
  cacheLoadedAt = nowMs;

  try {
    const db = getAdminDb();
    await db
      .collection(KNOWLEDGE_COLLECTION)
      .doc(entry.id)
      .set(
        {
          sampleQuery: entry.sampleQuery,
          normalizedQuery: entry.normalizedQuery,
          tokens: entry.tokens,
          reply: entry.reply,
          mode: entry.mode,
          source: entry.source,
          hitCount: entry.hitCount,
          positiveVotes: entry.positiveVotes,
          negativeVotes: entry.negativeVotes,
          updatedAtMs: nowMs,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  } catch {
    // Ignore bila Firestore Admin belum tersedia
  }

  return { entry, isNew: !similar };
}

export async function recordKnowledgeFeedback(params: {
  id?: string;
  query: string;
  reply?: string;
  vote: 'up' | 'down';
  correction?: string;
  mode: AppCategory | 'all';
}): Promise<LearnedQA | null> {
  if (params.correction && params.correction.trim()) {
    const { entry } = await upsertLearnedKnowledge({
      query: params.query,
      reply: params.correction.trim(),
      mode: params.mode,
      source: 'user_taught',
    });
    return entry;
  }

  const list = await listLearnedKnowledge(80);
  const target =
    (params.id ? list.find((e) => e.id === params.id) : undefined) ??
    list.find((e) => computeSimilarity(params.query, e.sampleQuery, e.tokens) >= 0.78);

  if (!target && params.vote === 'up' && params.reply) {
    const { entry } = await upsertLearnedKnowledge({
      query: params.query,
      reply: params.reply,
      mode: params.mode,
      source: 'gemini',
    });
    return recordKnowledgeFeedback({
      id: entry.id,
      query: params.query,
      vote: 'up',
      mode: params.mode,
    });
  }

  if (!target) return null;

  const updated: LearnedQA = {
    ...target,
    positiveVotes: target.positiveVotes + (params.vote === 'up' ? 1 : 0),
    negativeVotes: target.negativeVotes + (params.vote === 'down' ? 1 : 0),
    updatedAt: Date.now(),
  };

  cachedEntries = [updated, ...cachedEntries.filter((e) => e.id !== updated.id)];

  try {
    const db = getAdminDb();
    await db
      .collection(KNOWLEDGE_COLLECTION)
      .doc(updated.id)
      .set(
        {
          positiveVotes: updated.positiveVotes,
          negativeVotes: updated.negativeVotes,
          updatedAtMs: updated.updatedAt,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  } catch {
    // Ignore
  }

  return updated;
}

export async function logUnansweredRequest(query: string, mode: AppCategory): Promise<void> {
  const normalized = normalizeText(query);
  if (!normalized || normalized.length < 3) return;
  try {
    const db = getAdminDb();
    const docId = docIdFromNormalized(normalized, mode);
    await db
      .collection(UNANSWERED_COLLECTION)
      .doc(docId)
      .set(
        {
          sampleQuery: query.trim(),
          normalizedQuery: normalized,
          mode,
          count: FieldValue.increment(1),
          lastSeenAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  } catch {
    // Ignore
  }
}
