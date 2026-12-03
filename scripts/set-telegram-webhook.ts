/**
 * Script untuk mendaftarkan webhook bot Telegram ke domain Vercel.
 *
 * Cara pakai:
 *   npx tsx scripts/set-telegram-webhook.ts
 *
 * Env yang dibutuhkan (.env.local atau env sistem):
 *   TELEGRAM_BOT_TOKEN
 *   TELEGRAM_WEBHOOK_SECRET
 *   NEXT_PUBLIC_SITE_URL  (contoh: https://saku-koeh.vercel.app)
 */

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
