/**
 * Format pesan Telegram — Rupiah, rekap, tabel teks.
 * Semua fungsi pure (tidak ada I/O).
 */
import { formatRupiah } from '@/lib/finance/format';
import type { BotTransaction, BotWallet, BotBudget } from './repository';
import type { AppCategory } from '@/types/database';

// ── Escape MarkdownV2 ─────────────────────────────────────────────────────────

export function escMd(text: string): string {
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&');
}

// ── Rupiah ────────────────────────────────────────────────────────────────────

export function fmt(amount: number): string {
  return formatRupiah(amount);
}

// ── Mode label ────────────────────────────────────────────────────────────────

export function modeLabel(category: AppCategory): string {
  const map: Record<AppCategory, string> = {
    umkm: '🏪 UMKM',
    pelajar: '🎓 Pelajar',
    keluarga: '🏠 Keluarga',
  };
  return map[category];
}

// ── Saldo ─────────────────────────────────────────────────────────────────────

export function formatSaldo(wallets: BotWallet[]): string {
  if (wallets.length === 0) {
    return '📭 Belum ada dompet. Buka web SakuKOEH untuk menambahkan dompet.';
  }

  const typeIcon: Record<string, string> = { cash: '💵', bank: '🏦', ewallet: '📱' };
  const total = wallets.reduce((s, w) => s + w.balance, 0);

  const lines = wallets.map(
    (w) => `${typeIcon[w.type] ?? '💳'} *${escMd(w.name)}*: ${escMd(fmt(w.balance))}`
  );
  lines.push('', `💰 *Total: ${escMd(fmt(total))}*`);

  return lines.join('\n');
}

// ── Rekap transaksi ───────────────────────────────────────────────────────────

export function formatRekap(
  txs: BotTransaction[],
  label: string
): string {
  if (txs.length === 0) return `📭 Belum ada transaksi ${escMd(label)}.`;

  const totalIn = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalOut = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const selisih = totalIn - totalOut;

  return [
    `📊 *Rekap ${escMd(label)}*`,
    '',
    `📥 Pemasukan : ${escMd(fmt(totalIn))}`,
    `📤 Pengeluaran: ${escMd(fmt(totalOut))}`,
    `${selisih >= 0 ? '✅' : '⚠️'} Selisih    : ${escMd((selisih >= 0 ? '+' : '') + fmt(selisih))}`,
  ].join('\n');
}

// ── Riwayat 10 transaksi ──────────────────────────────────────────────────────

export function formatRiwayat(txs: BotTransaction[], page = 1): string {
  if (txs.length === 0) return '📭 Belum ada transaksi.';

  const lines = [`📋 *Riwayat Transaksi* \\(hal\\. ${page}\\)`, ''];
  for (const tx of txs) {
    const icon = tx.type === 'income' ? '📥' : tx.type === 'expense' ? '📤' : '🔄';
    const sign = tx.type === 'income' ? '+' : '-';
    const note = escMd(tx.note ?? 'Transaksi');
    const amount = escMd(fmt(tx.amount));
    const date = escMd(tx.transaction_date);
    lines.push(`${icon} *${sign}${amount}* — ${note}`);
    lines.push(`    📅 ${date}`);
  }

  return lines.join('\n');
}

// ── Anggaran ──────────────────────────────────────────────────────────────────

export function formatAnggaran(
  budgets: BotBudget[],
  txs: BotTransaction[],
  monthLabel: string
): string {
  if (budgets.length === 0) return '📭 Belum ada anggaran. Set di web SakuKOEH.';

  const lines = [`💼 *Anggaran ${escMd(monthLabel)}*`, ''];

  for (const budget of budgets) {
    const spent = txs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const pct = budget.limit_amount > 0 ? Math.round((spent / budget.limit_amount) * 100) : 0;
    const bar = buildProgressBar(pct);
    const status = pct >= 100 ? '🔴' : pct >= 80 ? '🟡' : '🟢';

    lines.push(`${status} *${escMd(budget.category_name)}*`);
    lines.push(`${bar} ${pct}%`);
    lines.push(`${escMd(fmt(spent))} / ${escMd(fmt(budget.limit_amount))}`);
    lines.push('');
  }

  return lines.join('\n');
}

function buildProgressBar(pct: number, width = 10): string {
  const filled = Math.min(width, Math.round((pct / 100) * width));
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

// ── Konfirmasi transaksi ──────────────────────────────────────────────────────

export function formatKonfirmasiTx(
  type: 'income' | 'expense',
  amount: number,
  note: string,
  walletName: string,
  date: string
): string {
  const icon = type === 'income' ? '📥' : '📤';
  const sign = type === 'income' ? '+' : '-';
  return [
    `${icon} *Konfirmasi Transaksi*`,
    '',
    `Jenis   : ${escMd(type === 'income' ? 'Pemasukan' : 'Pengeluaran')}`,
    `Nominal : *${escMd(sign + fmt(amount))}*`,
    `Catatan : ${escMd(note)}`,
    `Dompet  : ${escMd(walletName)}`,
    `Tanggal : ${escMd(date)}`,
    '',
    'Simpan transaksi ini?',
  ].join('\n');
}
