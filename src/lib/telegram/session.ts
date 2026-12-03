/**
 * State percakapan multi-langkah bot Telegram.
 * Disimpan di Firestore agar tahan restart serverless.
 */
import { getAdminDb } from '@/lib/firebase/admin';

const SESSION_TTL_MS = 10 * 60 * 1000; // 10 menit

export interface BotSession {
  step: string;
  data: Record<string, unknown>;
  expiresAt: Date;
}

export async function getSession(chatId: string): Promise<BotSession | null> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_sessions').doc(String(chatId)).get();
  if (!snap.exists) return null;

  const session = snap.data() as { step: string; data: Record<string, unknown>; expiresAt: { toDate?: () => Date } | Date };
  const expiresAt = session.expiresAt instanceof Date
    ? session.expiresAt
    : (session.expiresAt as { toDate: () => Date }).toDate();

  if (expiresAt.getTime() < Date.now()) {
    await clearSession(chatId);
    return null;
  }
  return { step: session.step, data: session.data, expiresAt };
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
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
}

export async function clearSession(chatId: string): Promise<void> {
  const db = getAdminDb();
  await db.collection('telegram_sessions').doc(String(chatId)).delete();
}
