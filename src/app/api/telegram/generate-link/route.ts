/**
 * POST /api/telegram/generate-link
 * Generate token linking untuk menghubungkan akun web ke Telegram.
 * Memerlukan Firebase ID token dari client.
 */
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth } from '@/lib/firebase/admin';
import { generateLinkToken, getLinkByUid } from '@/lib/telegram/linking';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // Verifikasi Firebase ID token dari header Authorization
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '');

    if (!idToken) {
      return NextResponse.json({ error: 'Token tidak ditemukan.' }, { status: 401 });
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    // Generate token baru
    const rawToken = await generateLinkToken(uid);
    const botUsername = process.env.TELEGRAM_BOT_USERNAME ?? 'SakuKOEH_bot';
    const deepLink = `https://t.me/${botUsername}?start=${rawToken}`;

    // Cek apakah sudah terhubung sebelumnya
    const existingLink = await getLinkByUid(uid);

    return NextResponse.json({
      deepLink,
      token: rawToken,
      expiresInMinutes: 10,
      alreadyLinked: !!existingLink,
      linkedUsername: existingLink?.telegramUsername ?? null,
    });
  } catch (err) {
    console.error('[generate-link] error:', err);
    // Pastikan selalu return JSON valid — jangan biarkan server crash tanpa response
    const message = err instanceof Error ? err.message : 'Gagal membuat kode linking.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '');
    if (!idToken) return NextResponse.json({ linked: false });

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const link = await getLinkByUid(decoded.uid);

    return NextResponse.json({
      linked: !!link,
      telegramUsername: link?.telegramUsername ?? null,
      telegramFirstName: link?.telegramFirstName ?? null,
      linkedAt: link?.linkedAt ?? null,
    });
  } catch {
    return NextResponse.json({ linked: false });
  }
}
