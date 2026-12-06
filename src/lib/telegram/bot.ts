/**
 * Inisialisasi bot grammY — singleton.
 * Import file ini HANYA dari server (Node.js runtime).
 */
import { Bot, Context, InlineKeyboard } from 'grammy';
import { getLinkByTelegramId } from './linking';
import {
  getBotUserProfile,
  getBotWallets,
  getRecentTransactions,
  getTransactionsByDateRange,
  addBotTransaction,
  deleteBotTransaction,
  getBotBudgets,
  getBotChildren,
} from './repository';
import { getSession, setSession, clearSession } from './session';
import { parseAmount, parseTelegramTransaction } from './parser';
import {
  escMd,
  fmt,
  modeLabel,
  formatSaldo,
  formatRekap,
  formatRiwayat,
  formatAnggaran,
} from './formatter';
import { classifyTransactionCategory } from '@/lib/constants/categories';
import { hitungSppStatus } from '@/lib/finance/spp-reminder';
import { getJakartaDateParts } from '@/lib/finance/engine';
import type { AppCategory } from '@/types/database';

interface BotContext extends Context {
  uid?: string;
}

let botInstance: Bot<BotContext> | null = null;
let botInitPromise: Promise<void> | null = null;

export function getBot(): Bot<BotContext> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN belum diset di environment variables.');
  }
  if (!botInstance) {
    botInstance = new Bot<BotContext>(token);
    registerHandlers(botInstance);
  }
  return botInstance;
}

/**
 * Pastikan grammY Bot sudah memanggil init() sebelum handleUpdate() pada serverless webhook.
 */
export async function getInitializedBot(): Promise<Bot<BotContext>> {
  const bot = getBot();
  if (!bot.isInited()) {
    if (!botInitPromise) {
      botInitPromise = bot.init().catch((err) => {
        botInitPromise = null;
        throw err;
      });
    }
    await botInitPromise;
  }
  return bot;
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

function formatNominalPlain(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

async function saveAndConfirmTransaction(
  ctx: BotContext,
  uid: string,
  params: {
    type: 'income' | 'expense';
    amount: number;
    description: string;
    categoryId: string;
    categoryLabel: string;
    transactionDate: string;
  }
): Promise<void> {
  const profile = await getBotUserProfile(uid);
  const category = profile?.active_category ?? 'pelajar';
  const wallets = await getBotWallets(uid, category);
  const walletId = wallets[0]?.id ?? 'default';

  try {
    await addBotTransaction(uid, {
      type: params.type,
      amount: params.amount,
      note: params.description,
      description: params.description,
      category_id: params.categoryId,
      category: params.categoryLabel,
      wallet_id: walletId,
      app_category: category,
      transaction_date: params.transactionDate,
      date: params.transactionDate,
      source: 'telegram',
    });
  } catch (err) {
    console.error('[bot] Gagal menyimpan transaksi ke Firestore:', err);
    await ctx.reply('Maaf, transaksi belum berhasil disimpan. Silakan coba kembali.');
    return;
  }

  const jenisLabel = params.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
  await ctx.reply(
    [
      'Transaksi berhasil dicatat!',
      `Kategori: ${params.categoryLabel}`,
      `Jenis: ${jenisLabel}`,
      `Nominal: ${formatNominalPlain(params.amount)}`,
      `Deskripsi: ${params.description}`,
      `Tanggal: ${params.transactionDate}`,
      'Transaksi sudah masuk ke akun sakuKOEH kamu.',
    ].join('\n')
  );
}

// ── Handler utama untuk catat transaksi ───────────────────────────────────────

async function processCatatText(ctx: BotContext, text: string): Promise<void> {
  const uid = ctx.uid;
  const senderId = ctx.from?.id ?? ctx.chat?.id;
  if (!uid || !senderId) return;

  const profile = await getBotUserProfile(uid);
  const activeMode: AppCategory = profile?.active_category ?? 'pelajar';

  const outcome = parseTelegramTransaction(text, activeMode);

  if (outcome.status === 'unrecognized') {
    await ctx.reply(
      [
        'Maaf, saya belum memahami pesan tersebut.',
        '',
        'Contoh pencatatan transaksi:',
        '• Pengeluaran makan 20k',
        '• Beli bensin 30 ribu',
        '• Pemasukan freelance 500000',
        '• Bayar listrik 150 ribu',
        '',
        'Ketik /bantuan untuk melihat semua perintah.',
      ].join('\n')
    );
    return;
  }

  if (outcome.status === 'incomplete') {
    await setSession(String(senderId), `clarify_${outcome.missing}`, {
      ...outcome.partial,
      activeMode,
    });
    await ctx.reply(outcome.prompt);
    return;
  }

  await clearSession(String(senderId));
  await saveAndConfirmTransaction(ctx, uid, {
    type: outcome.type,
    amount: outcome.amount,
    description: outcome.description,
    categoryId: outcome.categoryId,
    categoryLabel: outcome.categoryLabel,
    transactionDate: outcome.transactionDate,
  });
}

// ── Register semua handler ────────────────────────────────────────────────────

function registerHandlers(bot: Bot<BotContext>) {
  // ── /start ──────────────────────────────────────────────────────────────────
  bot.command('start', async (ctx) => {
    const token = ctx.match?.trim();
    const telegramUserId = String(ctx.from?.id ?? ctx.chat.id);
    const chatId = String(ctx.chat.id);

    if (!token) {
      const link = await getLinkByTelegramId(telegramUserId);
      if (link) {
        const profile = await getBotUserProfile(link.uid);
        await ctx.reply(
          `👋 Halo ${profile?.full_name ?? 'Kamu'}!\n\nAkun SakuKOEH kamu sudah terhubung.\nKetik /bantuan untuk lihat perintah.`
        );
      } else {
        await ctx.reply(
          '👋 Halo! Ini bot SakuKOEH.\n\nBuka web SakuKOEH → Pengaturan → Hubungkan Telegram untuk menghubungkan akun kamu.'
        );
      }
      return;
    }

    const { consumeLinkToken } = await import('./linking');
    const result = await consumeLinkToken(
      token,
      telegramUserId,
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
            : result.error === 'already_linked_other'
              ? '⚠️ Akun Telegram ini sudah terhubung ke akun SakuKOEH lain. Putuskan koneksi lama terlebih dahulu.'
              : '❌ Kode tidak valid.';
      await ctx.reply(msg);
      return;
    }

    const profile = await getBotUserProfile(result.uid!);
    await ctx.reply(
      `✅ Berhasil terhubung!\n\nHalo ${profile?.full_name ?? 'Kamu'}!\nSekarang kamu bisa langsung mencatat transaksi lewat chat ini, contoh: "Pengeluaran makan 20k".\nKetik /bantuan untuk lihat semua perintah.`
    );
  });

  // ── Middleware: wajib terhubung menggunakan Telegram User ID (message.from.id) ──
  bot.use(async (ctx, next) => {
    if (!ctx.chat) return next();

    const msgText = ctx.message?.text ?? '';
    if (msgText.startsWith('/start')) return next();

    const telegramUserId = String(ctx.from?.id ?? ctx.chat.id);
    const link = await getLinkByTelegramId(telegramUserId);

    if (!link) {
      if (ctx.message || ctx.callbackQuery) {
        await ctx.reply(
          '🔗 Akun Telegram kamu belum terhubung ke sakuKOEH.\n\nSilakan login ke web sakuKOEH → Pengaturan → Hubungkan Telegram untuk menghubungkan akun kamu.'
        );
      }
      return;
    }

    ctx.uid = link.uid;
    return next();
  });

  // ── /saldo ──────────────────────────────────────────────────────────────────
  bot.command('saldo', async (ctx) => {
    try {
      const uid = ctx.uid!;
      const profile = await getBotUserProfile(uid);
      const category = profile?.active_category ?? 'pelajar';
      const wallets = await getBotWallets(uid, category);

      if (wallets.length === 0) {
        const txs = await getRecentTransactions(uid, category, 200);
        const totalIn = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const totalOut = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        const net = totalIn - totalOut;
        await ctx.reply(
          `${modeLabel(category)}\n\n💰 Saldo tercatat dari transaksi: ${formatNominalPlain(net)}\n📥 Total Masuk: ${formatNominalPlain(totalIn)}\n📤 Total Keluar: ${formatNominalPlain(totalOut)}`
        );
        return;
      }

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
      await getAdminDb().collection('users').doc(uid).set({ active_category: category }, { merge: true });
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
    const senderId = String(ctx.from?.id ?? ctx.chat.id);
    if (text) {
      await processCatatText(ctx, text);
    } else {
      await setSession(senderId, 'awaiting_transaction');
      await ctx.reply(
        '💬 Ketik transaksi yang ingin dicatat.\n\nContoh: "Pengeluaran makan 20k" atau "Pemasukan freelance 500000"'
      );
    }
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
      '/saldo — saldo saat ini',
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
      '*Input cepat bahasa sehari\\-hari:*',
      '`Pengeluaran makan 20k`',
      '`Beli bensin 30 ribu`',
      '`Pemasukan freelance 500000`',
      '`Dapat uang dari orang tua 1 juta`',
    ].join('\n');
    await ctx.reply(help, { parse_mode: 'MarkdownV2' });
  });

  // ── Teks bebas & lanjutan klarifikasi multi-turn ─────────────────────────────
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith('/')) return;

    const uid = ctx.uid!;
    const senderId = String(ctx.from?.id ?? ctx.chat.id);
    const session = await getSession(senderId);

    if (session) {
      const profile = await getBotUserProfile(uid);
      const activeMode: AppCategory = (session.data['activeMode'] as AppCategory) ?? profile?.active_category ?? 'pelajar';

      if (session.step === 'clarify_amount') {
        const amt = parseAmount(text);
        if (amt && amt > 0) {
          const type = (session.data['type'] as 'income' | 'expense') ?? 'expense';
          const description = String(session.data['description'] ?? 'Transaksi');
          const transactionDate = String(session.data['transactionDate'] ?? todayStr());
          const cat = classifyTransactionCategory(type, description, activeMode);
          await clearSession(senderId);
          await saveAndConfirmTransaction(ctx, uid, {
            type,
            amount: amt,
            description,
            categoryId: cat.id,
            categoryLabel: cat.label,
            transactionDate,
          });
          return;
        }
      }

      if (session.step === 'clarify_description') {
        const cleanDesc = text.replace(/[.!?,;:]+$/, '').trim();
        const amount = Number(session.data['amount'] ?? 0);
        const transactionDate = String(session.data['transactionDate'] ?? todayStr());
        // Cek apakah balasan juga sekaligus mengandung jenis transaksi
        const nested = parseTelegramTransaction(`${cleanDesc} ${amount}`, activeMode);
        if (nested.status === 'ok') {
          await clearSession(senderId);
          await saveAndConfirmTransaction(ctx, uid, nested);
          return;
        }
        const inferredType = (session.data['type'] as 'income' | 'expense' | undefined);
        if (inferredType && cleanDesc && amount > 0) {
          const cat = classifyTransactionCategory(inferredType, cleanDesc, activeMode);
          await clearSession(senderId);
          await saveAndConfirmTransaction(ctx, uid, {
            type: inferredType,
            amount,
            description: cleanDesc.charAt(0).toUpperCase() + cleanDesc.slice(1),
            categoryId: cat.id,
            categoryLabel: cat.label,
            transactionDate,
          });
          return;
        }
      }

      if (session.step === 'clarify_type') {
        const lower = text.toLowerCase();
        const resolvedType =
          /\b(masuk|pemasukan|income)\b/.test(lower) ? 'income'
            : /\b(keluar|pengeluaran|expense|beli|bayar)\b/.test(lower) ? 'expense'
              : null;
        if (resolvedType) {
          const amount = Number(session.data['amount'] ?? 0);
          const description = String(session.data['description'] ?? 'Transaksi');
          const transactionDate = String(session.data['transactionDate'] ?? todayStr());
          const cat = classifyTransactionCategory(resolvedType, description, activeMode);
          await clearSession(senderId);
          await saveAndConfirmTransaction(ctx, uid, {
            type: resolvedType,
            amount,
            description,
            categoryId: cat.id,
            categoryLabel: cat.label,
            transactionDate,
          });
          return;
        }
      }

      if (session.step === 'awaiting_transaction') {
        await clearSession(senderId);
      }
    }

    await processCatatText(ctx, text);
  });
}
