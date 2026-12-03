/**
 * Inisialisasi bot grammY — singleton.
 * Import file ini HANYA dari server (Node.js runtime).
 */
import { Bot, Context, InlineKeyboard } from 'grammy';
import { getLinkByChatId } from './linking';
import {
  getBotUserProfile,
  getBotWallets,
  getRecentTransactions,
  getTransactionsByDateRange,
  addBotTransaction,
  deleteBotTransaction,
  getBotBudgets,
  getBotChildren,
  isUpdateProcessed,
  markUpdateProcessed,
} from './repository';
import { getSession, setSession, clearSession } from './session';
import { parseNaturalTransaction } from './parser';
import {
  escMd,
  fmt,
  modeLabel,
  formatSaldo,
  formatRekap,
  formatRiwayat,
  formatAnggaran,
  formatKonfirmasiTx,
} from './formatter';
import { hitungSppStatus } from '@/lib/finance/spp-reminder';
import { getJakartaDateParts } from '@/lib/finance/engine';
import type { AppCategory } from '@/types/database';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;

// Context diperluas dengan uid hasil lookup
interface BotContext extends Context {
  uid?: string;
}

let botInstance: Bot<BotContext> | null = null;

export function getBot(): Bot<BotContext> {
  if (!botInstance) {
    botInstance = new Bot<BotContext>(BOT_TOKEN);
    registerHandlers(botInstance);
  }
  return botInstance;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayStr(): string {
  return getJakartaDateParts().dateKey;
}

function monthRange(): { from: string; to: string; label: string } {
  const { year, month, monthKey } = getJakartaDateParts();
  return {
    from: `${monthKey}-01`,
    to: `${monthKey}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`,
    label: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
      new Date(year, month - 1)
    ),
  };
}

function weekRange(): { from: string; to: string } {
  const today = new Date();
  const day = today.getDay();
  const mon = new Date(today);
  mon.setDate(today.getDate() - ((day + 6) % 7));
  const f = (d: Date) => d.toISOString().slice(0, 10);
  return { from: f(mon), to: f(today) };
}

function errMsg(e: unknown): string {
  console.error('[bot] error:', e);
  return '⚠️ Terjadi kesalahan. Coba lagi atau buka web SakuKOEH.';
}

// ── Handler utama untuk catat transaksi ───────────────────────────────────────

async function processCatatText(ctx: BotContext, text: string): Promise<void> {
  const uid = ctx.uid;
  if (!uid || !ctx.chat) return;

  const parsed = parseNaturalTransaction(text);
  if (!parsed) {
    await ctx.reply(
      '❓ Format tidak dikenali\\.\n\nContoh:\n`makan 25rb`\n`\\+gaji 5jt`\n`parkir 5000`',
      { parse_mode: 'MarkdownV2' }
    );
    return;
  }

  const profile = await getBotUserProfile(uid);
  const category = profile?.active_category ?? 'pelajar';
  const wallets = await getBotWallets(uid, category);

  if (wallets.length === 0) {
    await ctx.reply('📭 Belum ada dompet\\. Buka web SakuKOEH untuk menambahkan dompet\\.', {
      parse_mode: 'MarkdownV2',
    });
    return;
  }

  const defaultWallet = wallets[0];
  const today = todayStr();

  const txData = {
    type: parsed.type as 'income' | 'expense',
    amount: parsed.amount,
    note: parsed.note,
    category_id: null as string | null,
    wallet_id: defaultWallet.id,
    app_category: category,
    transaction_date: today,
    source: 'telegram' as const,
  };

  const keyboard = new InlineKeyboard()
    .text('✅ Simpan', `tx_confirm:${encodeURIComponent(JSON.stringify(txData))}`)
    .text('❌ Batal', 'tx_cancel');

  await ctx.reply(
    formatKonfirmasiTx(txData.type, txData.amount, txData.note, defaultWallet.name, today),
    { parse_mode: 'MarkdownV2', reply_markup: keyboard }
  );
}

// ── Register semua handler ────────────────────────────────────────────────────

function registerHandlers(bot: Bot<BotContext>) {

  // ── /start ──────────────────────────────────────────────────────────────────
  bot.command('start', async (ctx) => {
    const token = ctx.match?.trim();
    const chatId = String(ctx.chat.id);

    if (!token) {
      const link = await getLinkByChatId(chatId);
      if (link) {
        const uid = String(link['uid']);
        const profile = await getBotUserProfile(uid);
        await ctx.reply(
          `👋 Halo *${escMd(profile?.full_name ?? 'Kamu')}*\\!\n\nAkun SakuKOEH kamu sudah terhubung\\.\nKetik /bantuan untuk lihat perintah\\.`,
          { parse_mode: 'MarkdownV2' }
        );
      } else {
        await ctx.reply(
          '👋 Halo\\! Ini bot *SakuKOEH*\\.\n\nBuka web SakuKOEH → Pengaturan → Hubungkan Telegram untuk mendapatkan kode linking\\.',
          { parse_mode: 'MarkdownV2' }
        );
      }
      return;
    }

    const { consumeLinkToken } = await import('./linking');
    const result = await consumeLinkToken(
      token,
      chatId,
      ctx.from?.username ?? null,
      ctx.from?.first_name ?? null
    );

    if (!result.success) {
      const msg =
        result.error === 'expired'
          ? '⏰ Kode sudah kedaluwarsa. Generate kode baru di web SakuKOEH.'
          : result.error === 'already_used'
            ? '⚠️ Kode ini sudah pernah dipakai.'
            : '❌ Kode tidak valid.';
      await ctx.reply(msg);
      return;
    }

    const profile = await getBotUserProfile(result.uid!);
    await ctx.reply(
      `✅ Berhasil terhubung\\!\n\nHalo *${escMd(profile?.full_name ?? 'Kamu')}*\\!\nKetik /bantuan untuk lihat perintah\\.`,
      { parse_mode: 'MarkdownV2' }
    );
  });

  // ── Middleware: wajib terhubung untuk semua command selain /start ────────────
  bot.use(async (ctx, next) => {
    if (!ctx.chat) return next();

    // Lewati /start
    const msgText = ctx.message?.text ?? '';
    if (msgText.startsWith('/start')) return next();

    const link = await getLinkByChatId(String(ctx.chat.id));
    if (!link) {
      const msgText = ctx.message?.text ?? '';
      if (msgText.startsWith('/start')) return next();
      if (ctx.message || ctx.callbackQuery) {
        await ctx.reply(
          '🔗 Akun belum terhubung\\.\n\nBuka web SakuKOEH → Pengaturan → Hubungkan Telegram\\.',
          { parse_mode: 'MarkdownV2' }
        );
      }
      return;
    }

    ctx.uid = String(link['uid']);
    return next();
  });

  // ── /saldo ──────────────────────────────────────────────────────────────────
  bot.command('saldo', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const wallets = await getBotWallets(uid, category);
      await ctx.reply(`${modeLabel(category)}\n\n${formatSaldo(wallets)}`, {
        parse_mode: 'MarkdownV2',
      });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /hariini ────────────────────────────────────────────────────────────────
  bot.command('hariini', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const today = todayStr();
      const txs = await getTransactionsByDateRange(uid, category, today, today);
      await ctx.reply(formatRekap(txs, 'Hari Ini'), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /minggu ─────────────────────────────────────────────────────────────────
  bot.command('minggu', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const { from, to } = weekRange();
      const txs = await getTransactionsByDateRange(uid, category, from, to);
      await ctx.reply(formatRekap(txs, 'Minggu Ini'), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /bulan ──────────────────────────────────────────────────────────────────
  bot.command('bulan', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const { from, to, label } = monthRange();
      const txs = await getTransactionsByDateRange(uid, category, from, to);
      await ctx.reply(formatRekap(txs, label), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /riwayat ────────────────────────────────────────────────────────────────
  bot.command('riwayat', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const txs = await getRecentTransactions(uid, category, 10);
      await ctx.reply(formatRiwayat(txs), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /anggaran ───────────────────────────────────────────────────────────────
  bot.command('anggaran', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const { from, to, label } = monthRange();
      const [budgets, txs] = await Promise.all([
        getBotBudgets(uid, category),
        getTransactionsByDateRange(uid, category, from, to),
      ]);
      await ctx.reply(formatAnggaran(budgets, txs, label), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /hapus ──────────────────────────────────────────────────────────────────
  bot.command('hapus', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const txs = await getRecentTransactions(uid, category, 1);
      if (txs.length === 0) {
        await ctx.reply('📭 Tidak ada transaksi untuk dihapus.');
        return;
      }
      const last = txs[0];
      const keyboard = new InlineKeyboard()
        .text(`✅ Ya, hapus ${fmt(last.amount)}`, `hapus_confirm:${last.id}`)
        .text('❌ Batal', 'hapus_cancel');

      await ctx.reply(
        `🗑️ Hapus transaksi terakhir?\n\n${escMd(last.note ?? 'Transaksi')} — *${escMd(fmt(last.amount))}*\n📅 ${escMd(last.transaction_date)}`,
        { parse_mode: 'MarkdownV2', reply_markup: keyboard }
      );
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  bot.callbackQuery(/^hapus_confirm:(.+)$/, async (ctx) => {
    try {
      const uid = ctx.uid!;
      const txId = ctx.match[1];
      const deleted = await deleteBotTransaction(uid, txId);
      await ctx.answerCallbackQuery();
      await ctx.editMessageText(
        deleted
          ? `✅ Transaksi *${escMd(fmt(deleted.amount))}* berhasil dihapus dan saldo dikembalikan\\.`
          : '❌ Transaksi tidak ditemukan.',
        { parse_mode: 'MarkdownV2' }
      );
    } catch (e) { await ctx.answerCallbackQuery({ text: errMsg(e) }); }
  });

  bot.callbackQuery('hapus_cancel', async (ctx) => {
    await ctx.answerCallbackQuery({ text: 'Dibatalkan' });
    await ctx.editMessageText('↩️ Penghapusan dibatalkan.');
  });

  // ── /spp (Keluarga) ─────────────────────────────────────────────────────────
  bot.command('spp', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      if (profile?.active_category !== 'keluarga') {
        await ctx.reply(
          'ℹ️ Perintah /spp hanya untuk mode Rumah Tangga\\.\nGunakan /mode untuk ganti mode\\.',
          { parse_mode: 'MarkdownV2' }
        );
        return;
      }
      const children = await getBotChildren(uid);
      if (children.length === 0) {
        await ctx.reply('📭 Belum ada data anak. Tambahkan di web SakuKOEH → Dashboard Rumah Tangga.');
        return;
      }
      const statuses = hitungSppStatus(
        children.map((c) => ({
          childId: c.id,
          childName: c.name,
          schoolName: c.school_name ?? '-',
          sppAmount: c.spp_amount,
          sppDueDay: c.spp_due_day,
        }))
      );
      const lines = ['🏫 *Status SPP Anak*', ''];
      for (const s of statuses) {
        const icon = s.status === 'terlambat' ? '🔴' : s.status === 'jatuh-tempo-segera' ? '🟡' : '🟢';
        lines.push(`${icon} *${escMd(s.childName)}* \\(${escMd(s.schoolName)}\\)`);
        lines.push(`💰 ${escMd(fmt(s.sppAmount))} — ${escMd(s.pesanReminder)}`);
        lines.push('');
      }
      await ctx.reply(lines.join('\n'), { parse_mode: 'MarkdownV2' });
    } catch (e) { await ctx.reply(errMsg(e)); }
  });

  // ── /mode ───────────────────────────────────────────────────────────────────
  bot.command('mode', async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text('🏪 UMKM', 'mode:umkm')
      .text('🎓 Pelajar', 'mode:pelajar')
      .text('🏠 Rumah Tangga', 'mode:keluarga');
    await ctx.reply('Pilih mode keuangan:', { reply_markup: keyboard });
  });

  bot.callbackQuery(/^mode:(.+)$/, async (ctx) => {
    try {
      const uid = ctx.uid!;
      const category = ctx.match[1] as AppCategory;
      const { getAdminDb } = await import('@/lib/firebase/admin');
      await getAdminDb().collection('users').doc(uid).update({ active_category: category });
      await ctx.answerCallbackQuery({ text: `✅ Mode diubah ke ${modeLabel(category)}` });
      await ctx.editMessageText(
        `✅ Mode aktif: *${escMd(modeLabel(category))}*`,
        { parse_mode: 'MarkdownV2' }
      );
    } catch (e) { await ctx.answerCallbackQuery({ text: errMsg(e) }); }
  });

  // ── /catat ───────────────────────────────────────────────────────────────────
  bot.command('catat', async (ctx) => {
    const text = ctx.match?.trim();
    if (text) {
      await processCatatText(ctx, text);
    } else {
      await setSession(String(ctx.chat.id), 'awaiting_transaction');
      await ctx.reply(
        '💬 Ketik nominal dan keterangan\\.\n\nContoh: `makan siang 25rb` atau `\\+gaji 5jt`',
        { parse_mode: 'MarkdownV2' }
      );
    }
  });

  // ── Callback konfirmasi / batal transaksi ─────────────────────────────────────
  bot.callbackQuery(/^tx_confirm:(.+)$/, async (ctx) => {
    try {
      const uid = ctx.uid!;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const txData = JSON.parse(decodeURIComponent(ctx.match[1])) as any;
      await addBotTransaction(uid, txData);
      await clearSession(String(ctx.chat!.id));
      await ctx.answerCallbackQuery({ text: '✅ Tersimpan!' });
      await ctx.editMessageText(
        `✅ *Transaksi dicatat\\!*\n\n${txData.type === 'income' ? '📥' : '📤'} ${escMd(txData.note)} — *${escMd(fmt(txData.amount))}*`,
        { parse_mode: 'MarkdownV2' }
      );
    } catch (e) { await ctx.answerCallbackQuery({ text: errMsg(e) }); }
  });

  bot.callbackQuery('tx_cancel', async (ctx) => {
    await clearSession(String(ctx.chat!.id));
    await ctx.answerCallbackQuery({ text: 'Dibatalkan' });
    await ctx.editMessageText('↩️ Transaksi dibatalkan.');
  });

  // ── /bantuan ─────────────────────────────────────────────────────────────────
  bot.command('bantuan', async (ctx) => {
    const help = [
      '📖 *Daftar Perintah SakuKOEH*',
      '',
      '*Transaksi*',
      '/catat — catat transaksi baru',
      '/hapus — hapus transaksi terakhir',
      '/riwayat — 10 transaksi terakhir',
      '',
      '*Laporan*',
      '/saldo — saldo semua dompet',
      '/hariini — rekap hari ini',
      '/minggu — rekap minggu ini',
      '/bulan — rekap bulan ini',
      '/anggaran — status anggaran bulanan',
      '',
      '*Lainnya*',
      '/mode — ganti mode \\(UMKM/Pelajar/Keluarga\\)',
      '/spp — reminder SPP anak \\(mode Keluarga\\)',
      '/bantuan — tampilkan pesan ini',
      '',
      '*Input cepat:*',
      '`makan 25rb` → catat pengeluaran',
      '`\\+gaji 5jt` → catat pemasukan',
      '`\\-parkir 5000` → catat pengeluaran',
    ].join('\n');
    await ctx.reply(help, { parse_mode: 'MarkdownV2' });
  });

  // ── Teks bebas (input natural) ────────────────────────────────────────────────
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith('/')) return;

    const chatId = String(ctx.chat.id);
    const session = await getSession(chatId);
    if (session?.step === 'awaiting_transaction') {
      await clearSession(chatId);
    }

    const parsed = parseNaturalTransaction(text);
    if (parsed) {
      await processCatatText(ctx, text);
      return;
    }

    await ctx.reply(
      '💡 Tidak mengerti\\. Ketik /bantuan untuk daftar perintah\\.',
      { parse_mode: 'MarkdownV2' }
    );
  });
}
