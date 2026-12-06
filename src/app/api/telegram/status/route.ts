/**
 * GET /api/telegram/status
 * Cek apakah Firebase Admin & env vars Telegram sudah terkonfigurasi dan bisa akses Firestore/Auth.
 */
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { formatAdminError } from '@/lib/firebase/admin';

export async function GET(): Promise<NextResponse> {
  const checks = {
    FIREBASE_PROJECT_ID: !!process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: !!process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: !!process.env.FIREBASE_PRIVATE_KEY,
    TELEGRAM_BOT_TOKEN: !!process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_BOT_USERNAME: !!process.env.TELEGRAM_BOT_USERNAME,
    TELEGRAM_WEBHOOK_SECRET: !!process.env.TELEGRAM_WEBHOOK_SECRET,
    CRON_SECRET: !!process.env.CRON_SECRET,
  };

  let adminInitOk = false;
  let firestoreOk = false;
  let authOk = false;
  let adminError = '';

  try {
    const { getAdminDb, getAdminAuth } = await import('@/lib/firebase/admin');
    const db = getAdminDb();
    const auth = getAdminAuth();
    adminInitOk = true;

    try {
      await auth.listUsers(1);
      authOk = true;
    } catch (e) {
      adminError = formatAdminError(e);
    }

    try {
      await db.collection('telegram_links').limit(1).get();
      firestoreOk = true;
    } catch (e) {
      adminError = adminError ? `${adminError} | ${formatAdminError(e)}` : formatAdminError(e);
    }
  } catch (e) {
    adminError = formatAdminError(e);
  }

  const allEnvOk = Object.values(checks).every(Boolean);

  return NextResponse.json({
    ok: allEnvOk && adminInitOk && firestoreOk && authOk,
    envChecks: checks,
    firebaseAdmin: {
      ok: adminInitOk && firestoreOk && authOk,
      initialized: adminInitOk,
      firestoreOk,
      authOk,
      error: adminError || null,
    },
  });
}
