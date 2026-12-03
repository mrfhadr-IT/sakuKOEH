/**
 * State percakapan multi-langkah bot Telegram.
 * Disimpan di Firestore agar tahan restart serverless.
 */
import { Timestamp } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/admin';

const SESSION_TTL_MS = 10 * 60 * 1000; // 10 menit

export interface BotSession {
  step: string;
  data: Record<string, unknown>;
  expiresAt: Timestamp;
}

export async function getSession(chatId: string): Promise<BotSession | null> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_sessions').doc(String(chatId)).get();
  if (!snap.exists) return null;
  const session = snap.data() as BotSession;
  if (session.expiresAt.toMillis() < Date.now()) {
    await clearSession(chatId);
    return null;
  }
  return session;
}

export async function setSession(
  chatId: string,
  step: string,
  data: Record<string, unknown> = {}
): Promise<void> {
  const db = getAdminDb();
  await db.collection('telegram_sessions').doc(String(chatId)).set({
    step,
    data,
    expiresAt: Timestamp.fromMillis(Date.now() + SESSION_TTL_MS),
  } satisfies BotSession);
}

export async function clearSession(chatId: string): Promise<void> {
  const db = getAdminDb();
  await db.collection('telegram_sessions').doc(String(chatId)).delete();
}
