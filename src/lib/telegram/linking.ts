/**
 * Logika linking akun web ↔ Telegram.
 * Semua operasi memakai Firebase Admin SDK (server-side only).
 */
import { createHash, randomBytes } from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/admin';

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 menit

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TelegramLink {
  uid: string;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  chatId: string;
  linkedAt: Timestamp;
  isActive: boolean;
}

export interface LinkToken {
  uid: string;
  expiresAt: Timestamp;
  usedAt: Timestamp | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(24).toString('base64url');
}

// ── Generate token (dipanggil dari web) ───────────────────────────────────────

export async function generateLinkToken(uid: string): Promise<string> {
  const db = getAdminDb();
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = Timestamp.fromMillis(Date.now() + TOKEN_TTL_MS);

  await db.collection('telegram_link_tokens').doc(tokenHash).set({
    uid,
    expiresAt,
    usedAt: null,
  } satisfies LinkToken);

  return rawToken;
}

// ── Validasi & konsumsi token (dipanggil dari bot /start) ─────────────────────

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
    const result = await db.runTransaction(async (tx) => {
      const tokenSnap = await tx.get(tokenRef);

      if (!tokenSnap.exists) return { success: false, error: 'not_found' as const };

      const data = tokenSnap.data() as LinkToken;

      if (data.usedAt !== null) return { success: false, error: 'already_used' as const };
      if (data.expiresAt.toMillis() < Date.now()) return { success: false, error: 'expired' as const };

      // Tandai token sebagai sudah dipakai
      tx.update(tokenRef, { usedAt: FieldValue.serverTimestamp() });

      // Simpan link
      tx.set(linkRef, {
        uid: data.uid,
        telegramUsername,
        telegramFirstName,
        linkedAt: FieldValue.serverTimestamp(),
        isActive: true,
      });

      return { success: true, uid: data.uid };
    });

    return result;
  } catch (err) {
    console.error('[linking] consumeLinkToken error:', err);
    return { success: false, error: 'not_found' };
  }
}

// ── Cari link berdasarkan chatId ──────────────────────────────────────────────

export async function getLinkByChatId(chatId: string): Promise<TelegramLink | null> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_links').doc(chatId).get();
  if (!snap.exists) return null;
  const data = snap.data() as TelegramLink;
  return data.isActive ? data : null;
}

// ── Cari link berdasarkan uid (untuk web) ─────────────────────────────────────

export async function getLinkByUid(uid: string): Promise<(TelegramLink & { chatId: string }) | null> {
  const db = getAdminDb();
  const snap = await db
    .collection('telegram_links')
    .where('uid', '==', uid)
    .where('isActive', '==', true)
    .limit(1)
    .get();

  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  const data = docSnap.data() as TelegramLink;
  return { ...data, chatId: docSnap.id };
}

// ── Putuskan koneksi ──────────────────────────────────────────────────────────

export async function unlinkAccount(uid: string): Promise<void> {
  const db = getAdminDb();
  const existing = await getLinkByUid(uid);
  if (!existing) return;

  await db.collection('telegram_links').doc(existing.chatId).update({ isActive: false });
}
