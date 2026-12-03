/**
 * DELETE /api/telegram/unlink
 * Putuskan koneksi akun Telegram.
 */
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth } from '@/lib/firebase/admin';
import { unlinkAccount } from '@/lib/telegram/linking';

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '');
    if (!idToken) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    await unlinkAccount(decoded.uid);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[unlink] error:', err);
    return NextResponse.json({ error: 'Gagal memutuskan koneksi.' }, { status: 500 });
  }
}
