/**
 * Script untuk mendaftarkan webhook bot Telegram ke domain Vercel.
 *
 * Cara pakai:
 *   npm run set-webhook
 *
 * Env yang dibutuhkan (.env.local):
 *   TELEGRAM_BOT_TOKEN
 *   TELEGRAM_WEBHOOK_SECRET
 *   NEXT_PUBLIC_SITE_URL
 */

import { readFileSync } from 'fs';
import { join } from 'path';

// Baca .env.local manual karena tsx tidak load Next.js env otomatis
function loadEnvLocal() {
  try {
    const envPath = join(process.cwd(), '.env.local');
    const content = readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // .env.local tidak ada — lanjut dengan env sistem
  }
}

loadEnvLocal();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://saku-koeh.vercel.app';

if (!BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN tidak ditemukan di env.');
  process.exit(1);
}

const webhookUrl = `${SITE_URL}/api/telegram/webhook`;

async function setWebhook() {
  console.log(`📡 Mendaftarkan webhook ke: ${webhookUrl}`);

  const body: Record<string, unknown> = {
    url: webhookUrl,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  };

  if (WEBHOOK_SECRET) {
    body.secret_token = WEBHOOK_SECRET;
    console.log('🔒 Secret token diset.');
  }

  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json() as { ok: boolean; description?: string };

  if (data.ok) {
    console.log('✅ Webhook berhasil didaftarkan!');
  } else {
    console.error('❌ Gagal mendaftarkan webhook:', data.description);
    process.exit(1);
  }

  // Verifikasi
  const infoRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
  const info = await infoRes.json() as { result?: { url: string; pending_update_count: number } };
  console.log('\nℹ️  Info webhook saat ini:');
  console.log('  URL:', info.result?.url);
  console.log('  Pending updates:', info.result?.pending_update_count);
}

setWebhook().catch(console.error);
