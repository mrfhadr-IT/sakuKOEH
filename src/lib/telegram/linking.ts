/**
 * Logika linking akun web ↔ Telegram.
 * Semua operasi memakai Firebase Admin SDK (server-side only).
 */
import { createHash, randomBytes } from 'crypto';
import { getAdminDb } from '@/lib/firebase/admin';

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 menit

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(24).toString('base64url');
}

// ── Generate token ────────────────────────────────────────────────────────────

export async function generateLinkToken(uid: string): Promise<string> {
  const db = getAdminDb();
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);

  await db.collection('telegram_link_tokens').doc(tokenHash).set({
    uid,
    expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    usedAt: null,
  });

  return rawToken;
}

// ── Konsumsi token ────────────────────────────────────────────────────────────

export interface ConsumeTokenResult {
  success: boolean;
  uid?: string;
  error?: 'not_found' | 'expired' | 'already_used';
}

export async function consumeLinkToken(
  rawToken: string,
  chatId: string,
  telegramUsername: string | null,
  telegramFirstName: string | null
): Promise<ConsumeTokenResult> {
  const db = getAdminDb();
  const tokenHash = hashToken(rawToken);
  const tokenRef = db.collection('telegram_link_tokens').doc(tokenHash);
  const linkRef = db.collection('telegram_links').doc(chatId);

  try {
    const result = await db.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
      const tokenSnap = await tx.get(tokenRef);
      if (!tokenSnap.exists) return { success: false, error: 'not_found' as const };

      const data = tokenSnap.data()!;
      if (data['usedAt'] !== null) return { success: false, error: 'already_used' as const };

      const expiresAt: Date = data['expiresAt'] instanceof Date
        ? data['expiresAt']
        : data['expiresAt'].toDate?.() ?? new Date(0);

      if (expiresAt.getTime() < Date.now()) return { success: false, error: 'expired' as const };

      tx.update(tokenRef, { usedAt: new Date() });
      tx.set(linkRef, {
        uid: data['uid'],
        telegramUsername,
        telegramFirstName,
        chatId,
        linkedAt: new Date(),
        isActive: true,
      });

      return { success: true, uid: data['uid'] as string };
    });

    return result;
  } catch (err) {
    console.error('[linking] consumeLinkToken error:', err);
    return { success: false, error: 'not_found' };
  }
}

// ── Lookup helpers ────────────────────────────────────────────────────────────

export async function getLinkByChatId(chatId: string): Promise<Record<string, unknown> | null> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_links').doc(chatId).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  return data['isActive'] ? data : null;
}

export async function getLinkByUid(uid: string): Promise<(Record<string, unknown> & { chatId: string }) | null> {
  const db = getAdminDb();
  // Query single-field (uid) lalu filter isActive di memori agar tidak butuh composite index Firestore
  const snap = await db
    .collection('telegram_links')
    .where('uid', '==', uid)
    .get();

  const activeDoc = snap.docs.find((d) => d.data()['isActive'] === true);
  if (!activeDoc) return null;
  return { ...activeDoc.data(), chatId: activeDoc.id };
}

export async function unlinkAccount(uid: string): Promise<void> {
  const db = getAdminDb();
  const existing = await getLinkByUid(uid);
  if (!existing) return;
  await db.collection('telegram_links').doc(existing.chatId).update({ isActive: false });
}
