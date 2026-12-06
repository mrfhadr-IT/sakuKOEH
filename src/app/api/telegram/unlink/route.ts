/**
 * DELETE /api/telegram/unlink
 * Putuskan koneksi akun Telegram.
 * Memerlukan Firebase ID token dari client pada header Authorization: Bearer <token>.
 */
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { formatAdminError, getAdminAuth } from '@/lib/firebase/admin';
import { unlinkAccount } from '@/lib/telegram/linking';

function isAuthError(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  return typeof code === 'string' && code.startsWith('auth/');
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    await unlinkAccount(decoded.uid);

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = formatAdminError(err);
    console.error('[unlink] error:', err);
    return NextResponse.json(
      { error: message },
      { status: isAuthError(err) ? 401 : 500 }
    );
  }
}
