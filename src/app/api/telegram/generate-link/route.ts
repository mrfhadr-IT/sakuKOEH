/**
 * POST /api/telegram/generate-link
 * Generate token linking untuk menghubungkan akun web ke Telegram.
 * Memerlukan Firebase ID token dari client pada header Authorization: Bearer <token>.
 */
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { formatAdminError, getAdminAuth } from '@/lib/firebase/admin';
import { generateLinkToken, getLinkByUid } from '@/lib/telegram/linking';

function isAuthError(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  return typeof code === 'string' && code.startsWith('auth/');
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!idToken) {
      return NextResponse.json(
        { error: 'Token autentikasi tidak ditemukan. Silakan login ulang.' },
        { status: 401 }
      );
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const rawToken = await generateLinkToken(uid);
    const botUsername = process.env.TELEGRAM_BOT_USERNAME ?? 'SakuKOEH_bot';
    const deepLink = `https://t.me/${botUsername}?start=${rawToken}`;
    const existingLink = await getLinkByUid(uid);

    return NextResponse.json({
      deepLink,
      token: rawToken,
      expiresInMinutes: 10,
      alreadyLinked: !!existingLink,
      linkedUsername: existingLink?.telegramUsername ?? null,
    });
  } catch (err) {
    const message = formatAdminError(err);
    console.error('[generate-link] error:', err);
    return NextResponse.json(
      { error: message },
      { status: isAuthError(err) ? 401 : 500 }
    );
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) return NextResponse.json({ linked: false });

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const link = await getLinkByUid(decoded.uid);

    return NextResponse.json({
      linked: !!link,
      telegramUserId: link?.telegramUserId ?? null,
      telegramUsername: link?.telegramUsername ?? null,
      telegramFirstName: link?.telegramFirstName ?? null,
      linkedAt: link?.linkedAt ?? null,
    });
  } catch (err) {
    console.error('[generate-link GET] error:', err);
    return NextResponse.json({ linked: false, error: formatAdminError(err) });
  }
}
