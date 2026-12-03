/**
 * GET /api/telegram/status
 * Cek apakah Firebase Admin & env vars Telegram sudah terkonfigurasi dengan benar.
 * Gunakan ini untuk debugging — hapus setelah setup selesai.
 */
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';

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

  // Coba inisialisasi Firebase Admin
  let adminOk = false;
  let adminError = '';
  try {
    const { getAdminDb } = await import('@/lib/firebase/admin');
    getAdminDb();
    adminOk = true;
  } catch (e) {
    adminError = e instanceof Error ? e.message : String(e);
  }

  const allEnvOk = Object.values(checks).every(Boolean);

  return NextResponse.json({
    ok: allEnvOk && adminOk,
    envChecks: checks,
    firebaseAdmin: { ok: adminOk, error: adminError || null },
  });
}
