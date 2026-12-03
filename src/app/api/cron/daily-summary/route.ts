/**
 * GET /api/cron/daily-summary
 * Kirim ringkasan harian ke semua user yang aktif di Telegram.
 * Dipanggil via GitHub Actions atau Vercel Cron (1x/hari).
 */
export const runtime = 'nodejs';
export const maxDuration = 55;

import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase/admin';
import { getRecentTransactions, getTransactionsByDateRange } from '@/lib/telegram/repository';
import { formatRekap, escMd, fmt } from '@/lib/telegram/formatter';
import { getJakartaDateParts } from '@/lib/finance/engine';
import type { AppCategory } from '@/types/database';

const CRON_SECRET = process.env.CRON_SECRET ?? '';

export async function GET(req: NextRequest): Promise<NextResponse> {
  // Proteksi dengan CRON_SECRET
  const auth = req.headers.get('authorization') ?? '';
  if (CRON_SECRET && auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
  if (!BOT_TOKEN) return NextResponse.json({ error: 'BOT_TOKEN not set' }, { status: 500 });

  const db = getAdminDb();
  const today = getJakartaDateParts().dateKey;
  let sent = 0;
  let errors = 0;

  try {
    // Ambil semua link aktif
    const linksSnap = await db.collection('telegram_links').where('isActive', '==', true).get();

    for (const doc of linksSnap.docs) {
      const link = doc.data() as { uid: string; chatId: string };
      try {
        // Ambil profil user
        const userSnap = await db.collection('users').doc(link.uid).get();
        if (!userSnap.exists) continue;
        const profile = userSnap.data() as { active_category?: AppCategory; full_name?: string };
        const category = profile.active_category ?? 'pelajar';

        const txs = await getTransactionsByDateRange(link.uid, category, today, today);
        const rekap = formatRekap(txs, 'Hari Ini');

        const totalIn = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const totalOut = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

        const greeting = `🌙 *Rekap Harian SakuKOEH*\n📅 ${escMd(today)}\n\n`;

        await sendTelegramMessage(BOT_TOKEN, link.chatId, greeting + rekap);
        sent++;

        // Jeda 50ms antar pesan untuk menghindari rate limit Telegram
        await sleep(50);
      } catch (e) {
        console.error(`[cron] gagal kirim ke ${link.chatId}:`, e);
        errors++;
      }
    }
  } catch (e) {
    console.error('[cron] daily-summary error:', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }

  return NextResponse.json({ ok: true, sent, errors, date: today });
}

async function sendTelegramMessage(token: string, chatId: string, text: string): Promise<void> {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'MarkdownV2' }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Telegram API error: ${err}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
