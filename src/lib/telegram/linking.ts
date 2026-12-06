/**
 * Logika linking akun web ↔ Telegram.
 * Menggunakan Telegram User ID (message.from.id) sebagai identitas utama,
 * dan memastikan satu Telegram ID hanya terhubung ke satu Firebase UID.
 * Semua operasi memakai Firebase Admin SDK (server-side only).
 */
import { createHash, randomBytes } from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/admin';

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 menit

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(24).toString('base64url');
}

export interface TelegramLinkRecord {
  uid: string;
  telegramUserId: string;
  chatId: string;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  linkedAt: string | null;
  isActive: boolean;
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
    createdAt: FieldValue.serverTimestamp(),
  });

  return rawToken;
}

// ── Konsumsi token ────────────────────────────────────────────────────────────

export interface ConsumeTokenResult {
  success: boolean;
  uid?: string;
  error?: 'not_found' | 'expired' | 'already_used' | 'already_linked_other';
}

export async function consumeLinkToken(
  rawToken: string,
  telegramUserId: string,
  chatId: string,
  telegramUsername: string | null,
  telegramFirstName: string | null
): Promise<ConsumeTokenResult> {
  const db = getAdminDb();
  const tokenHash = hashToken(rawToken);
  const tokenRef = db.collection('telegram_link_tokens').doc(tokenHash);
  // Gunakan telegramUserId sebagai document ID utama agar 1 Telegram ID = maksimal 1 UID
  const linkRef = db.collection('telegram_links').doc(String(telegramUserId));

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

      const targetUid = String(data['uid']);

      // Pastikan Telegram ID ini belum aktif terhubung ke Firebase UID yang berbeda
      const existingLinkSnap = await tx.get(linkRef);
      if (existingLinkSnap.exists) {
        const existingData = existingLinkSnap.data()!;
        if (existingData['isActive'] === true && existingData['uid'] !== targetUid) {
          return { success: false, error: 'already_linked_other' as const };
        }
      }

      // Nonaktifkan link lama milik UID ini jika sebelumnya memakai Telegram ID lain
      const userOldLinks = await db
        .collection('telegram_links')
        .where('uid', '==', targetUid)
        .get();
      for (const oldDoc of userOldLinks.docs) {
        if (oldDoc.id !== String(telegramUserId) && oldDoc.data()['isActive'] === true) {
          tx.update(oldDoc.ref, { isActive: false, updatedAt: FieldValue.serverTimestamp() });
        }
      }

      tx.update(tokenRef, { usedAt: FieldValue.serverTimestamp() });
      tx.set(linkRef, {
        uid: targetUid,
        telegramUserId: String(telegramUserId),
        chatId: String(chatId),
        telegramUsername,
        telegramFirstName,
        linkedAt: FieldValue.serverTimestamp(),
        isActive: true,
      });

      return { success: true, uid: targetUid };
    });

    return result;
  } catch (err) {
    console.error('[linking] consumeLinkToken error:', err);
    return { success: false, error: 'not_found' };
  }
}

// ── Lookup helpers ────────────────────────────────────────────────────────────

function serializeTimestamp(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return null;
}

export async function getLinkByTelegramId(telegramUserId: string): Promise<TelegramLinkRecord | null> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_links').doc(String(telegramUserId)).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  if (!data['isActive']) return null;
  return {
    uid: String(data['uid']),
    telegramUserId: String(data['telegramUserId'] ?? snap.id),
    chatId: String(data['chatId'] ?? snap.id),
    telegramUsername: (data['telegramUsername'] as string | null) ?? null,
    telegramFirstName: (data['telegramFirstName'] as string | null) ?? null,
    linkedAt: serializeTimestamp(data['linkedAt']),
    isActive: true,
  };
}

/** Alias kompatibel untuk pemanggil lama */
export async function getLinkByChatId(chatIdOrUserId: string): Promise<TelegramLinkRecord | null> {
  return getLinkByTelegramId(chatIdOrUserId);
}

export async function getLinkByUid(uid: string): Promise<TelegramLinkRecord | null> {
  const db = getAdminDb();
  // Query single-field (uid) lalu filter isActive di memori agar tidak butuh composite index Firestore
  const snap = await db
    .collection('telegram_links')
    .where('uid', '==', uid)
    .get();

  const activeDoc = snap.docs.find((d) => d.data()['isActive'] === true);
  if (!activeDoc) return null;
  const data = activeDoc.data();
  return {
    uid: String(data['uid']),
    telegramUserId: String(data['telegramUserId'] ?? activeDoc.id),
    chatId: String(data['chatId'] ?? activeDoc.id),
    telegramUsername: (data['telegramUsername'] as string | null) ?? null,
    telegramFirstName: (data['telegramFirstName'] as string | null) ?? null,
    linkedAt: serializeTimestamp(data['linkedAt']),
    isActive: true,
  };
}

export async function unlinkAccount(uid: string): Promise<void> {
  const db = getAdminDb();
  const snap = await db
    .collection('telegram_links')
    .where('uid', '==', uid)
    .get();
  for (const docSnap of snap.docs) {
    if (docSnap.data()['isActive'] === true) {
      await docSnap.ref.update({
        isActive: false,
        unlinkedAt: FieldValue.serverTimestamp(),
      });
    }
  }
}
