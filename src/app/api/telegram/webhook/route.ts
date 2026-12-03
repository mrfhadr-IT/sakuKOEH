/**
 * POST /api/telegram/webhook
 * Entry point webhook Telegram — WAJIB Node.js runtime (firebase-admin tidak jalan di Edge).
 */
export const runtime = 'nodejs';
export const maxDuration = 25;

import { NextRequest, NextResponse } from 'next/server';
import { getBot } from '@/lib/telegram/bot';
import { isUpdateProcessed, markUpdateProcessed } from '@/lib/telegram/repository';

const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';

export async function POST(req: NextRequest): Promise<NextResponse> {
  // 1. Verifikasi secret token
  const incomingSecret = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
  if (WEBHOOK_SECRET && incomingSecret !== WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { update_id?: number; [key: string]: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const updateId = body.update_id;

  // 2. Idempoten — abaikan update yang sudah diproses
  if (updateId !== undefined) {
    const alreadyProcessed = await isUpdateProcessed(updateId);
    if (alreadyProcessed) {
      return NextResponse.json({ ok: true, skipped: true });
    }
    await markUpdateProcessed(updateId);
  }

  // 3. Proses update dengan grammY
  try {
    const bot = getBot();
    // Cast ke any karena grammY expects typed Update tapi kita dapat raw JSON
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await bot.handleUpdate(body as any);
  } catch (err) {
    // Log error tapi tetap return 200 agar Telegram tidak retry
    console.error('[webhook] handleUpdate error:', err);
  }

  return NextResponse.json({ ok: true });
}
