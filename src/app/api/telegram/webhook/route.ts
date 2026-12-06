/**
 * POST /api/telegram/webhook
 * Entry point webhook Telegram — WAJIB Node.js runtime (firebase-admin tidak jalan di Edge).
 */
export const runtime = 'nodejs';
export const maxDuration = 25;

import { NextRequest, NextResponse } from 'next/server';
import { getInitializedBot } from '@/lib/telegram/bot';
import { acquireUpdateLock, releaseUpdateLock } from '@/lib/telegram/repository';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';

  // 1. Verifikasi secret token dari header Telegram
  const incomingSecret = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
  if (webhookSecret && incomingSecret !== webhookSecret) {
    console.warn('[webhook] Rejected request: invalid x-telegram-bot-api-secret-token');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    update_id?: number;
    message?: {
      chat?: { id?: number };
      from?: { id?: number; username?: string };
      text?: string;
    };
    callback_query?: {
      from?: { id?: number };
      data?: string;
    };
    [key: string]: unknown;
  };
  try {
    body = await req.json();
  } catch {
    console.warn('[webhook] Rejected request: invalid JSON body');
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const updateId = body.update_id;
  const fromId = body.message?.from?.id ?? body.callback_query?.from?.id ?? null;
  const chatId = body.message?.chat?.id ?? null;
  const previewText = body.message?.text ? body.message.text.slice(0, 80) : body.callback_query?.data ?? null;

  console.info('[webhook] Incoming update', { updateId, fromId, chatId, previewText });

  // 2. Idempoten atomik berbasis update_id agar pesan duplikat tidak tercatat dua kali
  let lockAcquired = false;
  if (typeof updateId === 'number') {
    try {
      lockAcquired = await acquireUpdateLock(updateId);
      if (!lockAcquired) {
        console.info('[webhook] Duplicate update skipped', { updateId });
        return NextResponse.json({ ok: true, skipped: true });
      }
    } catch (err) {
      console.error('[webhook] Failed checking/acquiring update lock:', err);
      return NextResponse.json({ error: 'Update lock error' }, { status: 500 });
    }
  }

  // 3. Proses update dengan grammY (wajib init sebelum handleUpdate)
  try {
    const bot = await getInitializedBot();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await bot.handleUpdate(body as any);
  } catch (err) {
    console.error('[webhook] handleUpdate error:', { updateId, fromId, error: err });
    if (typeof updateId === 'number' && lockAcquired) {
      await releaseUpdateLock(updateId);
    }
  }

  return NextResponse.json({ ok: true });
}
