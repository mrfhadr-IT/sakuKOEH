'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Category, IncCategory, Target, Transaction } from '@/hooks/useDompetku';
import type { DailyLimitResult } from '@/lib/finance/daily-limit';
import type { RadarSignal } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import CategoryIcon from '@/components/CategoryIcon';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  MinusCircle,
  PieChart,
  Plus,
  Radar,
  Search,
  SlidersHorizontal,
  Target as TargetIcon,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';

interface PelajarStitchSuiteProps {
  hasData: boolean;
  currentBalance: number;
  incomeMonth: number;
  expenseMonth: number;
  spentToday: number;
  allowanceDay: number;
  unpaidFixedCosts?: number;
  dailyLimit: DailyLimitResult;
  radarSignals: RadarSignal[];
  cats: Category[];
  incCats: IncCategory[];
  tx: Transaction[];
  targets: Target[];
  todayKey: string;
  onAddTransaction: (type: 'in' | 'out', name: string, amount: number, categoryId: string, date: string) => void;
  onOpenRadarTab: () => void;
  onOpenOnboarding: () => void;
  externalTxModalOpen?: boolean;
  onExternalTxModalClose?: () => void;
}

export default function PelajarStitchSuite({
  hasData,
  currentBalance,
  incomeMonth,
  expenseMonth,
  spentToday,
  allowanceDay,
  unpaidFixedCosts = 0,
  dailyLimit,
  radarSignals,
  cats,
  incCats,
  tx,
  targets,
  todayKey,
  onAddTransaction,
  onOpenRadarTab,
  onOpenOnboarding,
  externalTxModalOpen,
  onExternalTxModalClose,
}: PelajarStitchSuiteProps) {
  const [chartRange, setChartRange] = useState<'7 Hari' | '30 Hari' | 'Semester Ini'>('Semester Ini');
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [txPage, setTxPage] = useState(1);

  const [internalTxModal, setInternalTxModal] = useState(false);
  const showTxModal = externalTxModalOpen ?? internalTxModal;
  const setShowTxModal = (v: boolean) => {
    setInternalTxModal(v);
    if (!v) onExternalTxModalClose?.();
  };
  const [txType, setTxType] = useState<'in' | 'out'>('out');
  const [txName, setTxName] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCat, setTxCat] = useState(cats[0]?.id || 'makan');

  const totalBudget = useMemo(() => cats.reduce((s, c) => s + (c.b || 0), 0), [cats]);
  const sisaAnggaran = Math.max(0, totalBudget - expenseMonth);
  const hasBudgetSet = totalBudget > 0;
  const expenseRatioPct =
    incomeMonth > 0 ? Math.round((expenseMonth / incomeMonth) * 1000) / 10 : 0;
  const savingRatioPct =
    incomeMonth > 0 ? Math.max(0, Math.round(((incomeMonth - expenseMonth) / incomeMonth) * 1000) / 10) : 0;

  // ── Grafik Arus Keuangan (Pemasukan vs Pengeluaran) ──
  const chartSeries = useMemo(() => {
    const byPeriod = new Map<string, { inAmt: number; outAmt: number }>();
    for (const t of tx) {
      const key = chartRange === 'Semester Ini' ? t.d.slice(0, 7) : t.d;
      const cur = byPeriod.get(key) || { inAmt: 0, outAmt: 0 };
      if (t.type === 'in') cur.inAmt += t.a;
      else cur.outAmt += t.a;
      byPeriod.set(key, cur);
    }
    const sorted = Array.from(byPeriod.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const slice = sorted.slice(chartRange === '7 Hari' ? -7 : chartRange === '30 Hari' ? -10 : -6);
    if (slice.length === 0) {
      return [{ label: 'Bulan Ini', inAmt: incomeMonth, outAmt: expenseMonth }];
    }
    return slice.map(([k, v]) => ({
      label: chartRange === 'Semester Ini' ? k : k.slice(5),
      inAmt: v.inAmt,
      outAmt: v.outAmt,
    }));
  }, [tx, chartRange, incomeMonth, expenseMonth]);

  const maxChartVal = Math.max(
    1,
    ...chartSeries.flatMap((s) => [s.inAmt, s.outAmt])
  );

  const todayUsedPct =
    dailyLimit.batasHarian > 0
      ? Math.min(100, Math.round((spentToday / dailyLimit.batasHarian) * 1000) / 10)
      : 0;
  const todayRemaining = Math.max(0, dailyLimit.batasHarian - spentToday);

  // ── Realisasi Pos Anggaran ──
  const categoryStats = useMemo(() => {
    return cats.map((c) => {
      const spent = tx
        .filter((t) => t.type === 'out' && t.c === c.id)
        .reduce((s, t) => s + t.a, 0);
      const pct = c.b > 0 ? Math.min(100, Math.round((spent / c.b) * 100)) : 0;
      return { ...c, spent, pct };
    });
  }, [cats, tx]);

  // ── Riwayat Transaksi Terbaru ──
  const filteredTx = useMemo(() => {
    const q = txSearch.toLowerCase().trim();
    return [...tx]
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .filter((t) => {
        if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
        if (!q) return true;
        return t.n.toLowerCase().includes(q) || t.c.toLowerCase().includes(q);
      });
  }, [tx, txSearch, txTypeFilter]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredTx.length / pageSize));
  const pagedTx = filteredTx.slice((txPage - 1) * pageSize, txPage * pageSize);

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!txName.trim() || amt <= 0) return;
    onAddTransaction(
      txType,
      txName.trim(),
      amt,
      txCat || (txType === 'in' ? incCats[0]?.id || 'kiriman' : cats[0]?.id || 'makan'),
      todayKey
    );
    setTxName('');
    setTxAmount('');
    setShowTxModal(false);
    setTxPage(1);
  };

  // Konfigurasi tampilan status batas harian (selalu ikon + teks)
  const heroStatusMeta = !hasData
    ? {
        label: 'Belum ada data',
        badgeClass: 'bg-gray-100 text-gray-800 border-gray-300',
        Icon: MinusCircle,
      }
    : dailyLimit.status === 'aman'
    ? {
        label: 'Aman',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        Icon: CheckCircle2,
      }
    : dailyLimit.status === 'hati-hati'
    ? {
        label: 'Waspada',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        Icon: AlertTriangle,
      }
    : {
        label: 'Kritis',
        badgeClass: 'bg-red-50 text-red-800 border-red-200',
        Icon: AlertOctagon,
      };
  const HeroStatusIcon = heroStatusMeta.Icon;

  return (
    <div className="space-y-5">
      {/* A. KARTU UTAMA: BATAS BELANJA HARI INI + TAMBAH TRANSAKSI */}
      <section
        aria-label="Batas belanja hari ini"
        className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Hari Ini Boleh Belanja Berapa?
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${heroStatusMeta.badgeClass}`}
              >
                <HeroStatusIcon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                <span>{heroStatusMeta.label}</span>
              </span>
            </div>

            {!hasData ? (
              <div className="space-y-1">
                <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                  Belum ada data
                </p>
                <p className="text-xs sm:text-sm text-gray-600 max-w-xl">
                  Isi uang saku bulanan dan tanggal kiriman agar SakuKOEH dapat menghitung batas belanja aman per hari Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-3xl sm:text-4xl font-extrabold text-gray-900 tabular-nums">
                    {formatRupiah(dailyLimit.batasHarian)}
                  </p>
                  <span className="text-sm font-semibold text-gray-600">/ hari</span>
                </div>
                <p className="text-xs sm:text-sm text-gray-700">
                  Sisa hari ini:{' '}
                  <strong className="text-emerald-800 tabular-nums">{formatRupiah(todayRemaining)}</strong>
                  {' • '}Terpakai:{' '}
                  <strong className="text-gray-900 tabular-nums">{formatRupiah(spentToday)}</strong>
                  {' • '}Siklus tgl {allowanceDay} ({dailyLimit.sisaHari} hari lagi)
                </p>
                {unpaidFixedCosts > 0 && (
                  <p className="text-xs text-gray-600 tabular-nums">
                    Sudah menyisihkan biaya tetap kos &amp; internet sebesar {formatRupiah(unpaidFixedCosts)}.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5 flex-shrink-0">
            {!hasData && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-bold transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                <span>Isi Data Awal</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowTxModal(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Transaksi</span>
            </button>
          </div>
        </div>

        {hasData && (
          <div className="pt-2 border-t border-gray-100 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
              <span>Pemakaian batas harian ({todayUsedPct}%)</span>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="min-h-[44px] sm:min-h-0 py-1 font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Atur uang saku &amp; biaya tetap</span>
              </button>
            </div>
            <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  todayUsedPct >= 90
                    ? 'bg-red-600'
                    : todayUsedPct >= 75
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${todayUsedPct}%` }}
              />
            </div>
            <p className="text-xs text-gray-600">{dailyLimit.pesanStatus}</p>
          </div>
        )}
      </section>

      {/* B. RINGKASAN: SALDO, PEMASUKAN, PENGELUARAN, SISA ANGGARAN */}
      <section aria-label="Ringkasan keuangan" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Saldo Aktif</span>
            <Wallet className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-gray-900 tabular-nums">
            {hasData ? formatRupiah(currentBalance) : 'Belum ada data'}
          </p>
          <p className="text-xs text-gray-600">
            {hasData ? 'Rekening & uang tunai tersedia' : 'Isi uang saku awal untuk mulai'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Pemasukan</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums">
            {hasData ? formatRupiah(incomeMonth) : 'Belum ada data'}
          </p>
          <p className="text-xs text-gray-600">Kiriman, part-time &amp; beasiswa</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Pengeluaran</span>
            <ArrowUpRight className="w-4 h-4 text-red-600" aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-gray-900 tabular-nums">
            {hasData ? formatRupiah(expenseMonth) : 'Belum ada data'}
          </p>
          <p className="text-xs text-gray-600 tabular-nums">
            {hasData
              ? incomeMonth > 0
                ? `${expenseRatioPct}% dari pemasukan`
                : 'Total belanja periode ini'
              : 'Belum ada transaksi tercatat'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-gray-600">
            <span>Sisa Anggaran</span>
            <PieChart className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          {!hasData || !hasBudgetSet ? (
            <>
              <p className="text-xl sm:text-2xl font-extrabold text-gray-900">
                Belum ada data
              </p>
              <p className="text-xs text-gray-600 inline-flex items-center gap-1">
                <MinusCircle className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" aria-hidden="true" />
                <span>Atur kuota kategori di Budget</span>
              </p>
            </>
          ) : (
            <>
              <p className="text-xl sm:text-2xl font-extrabold text-gray-900 tabular-nums">
                {formatRupiah(sisaAnggaran)}
              </p>
              <p
                className={`text-xs font-semibold inline-flex items-center gap-1 ${
                  sisaAnggaran > 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {sisaAnggaran > 0 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Dalam batas rencana anggaran</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Anggaran bulanan terpakai penuh</span>
                  </>
                )}
              </p>
            </>
          )}
        </div>
      </section>

      {/* C. ANGGARAN PER KATEGORI & TARGET TABUNGAN */}
      <section aria-label="Anggaran per kategori dan target tabungan" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Realisasi Pos Anggaran */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                Anggaran per Kategori
              </h2>
              <p className="text-xs text-gray-600">
                Kuota pengeluaran bulanan pelajar (Makan, Kos, Transportasi &amp; lainnya)
              </p>
            </div>
            <Link
              href="/budget"
              className="min-h-[44px] inline-flex items-center px-3.5 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 tabular-nums"
            >
              Atur Budget ({formatRupiah(totalBudget)})
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {categoryStats.map((c) => {
              const isOver = c.b > 0 && c.spent > c.b;
              const isNear = c.b > 0 && !isOver && c.pct >= 85;
              return (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-gray-900 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center justify-center flex-shrink-0">
                        <CategoryIcon categoryId={c.id} className="w-4 h-4" />
                      </span>
                      <span className="truncate">{c.n}</span>
                    </span>
                    <span
                      className={`font-extrabold tabular-nums flex-shrink-0 ${
                        c.b === 0
                          ? 'text-gray-600'
                          : isOver
                          ? 'text-red-700'
                          : isNear
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {c.b > 0 ? `${c.pct}%` : 'Belum diatur'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 truncate">{c.s}</p>
                  <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${c.pct}%`,
                        backgroundColor: isOver ? '#DC2626' : isNear ? '#D97706' : '#059669',
                      }}
                    />
                  </div>
                  <p className="text-xs text-gray-700 tabular-nums">
                    <strong className="text-gray-900">{formatRupiah(c.spent)}</strong>
                    {' / '}
                    {c.b > 0 ? formatRupiah(c.b) : 'Rp 0'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Target Tabungan */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                Target Tabungan
              </h2>
              <Link
                href="/target"
                className="min-h-[44px] inline-flex items-center px-2.5 text-xs font-bold text-emerald-700 hover:underline"
              >
                Kelola
              </Link>
            </div>
            {targets.length === 0 ? (
              <div className="text-xs text-gray-700 bg-gray-50 border border-gray-200 p-4 rounded-xl text-center space-y-1.5">
                <p className="font-bold text-gray-900">Belum ada data target</p>
                <p className="text-gray-600">
                  Buat target dana darurat, laptop, atau kebutuhan kuliah Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {targets.slice(0, 3).map((t, idx) => {
                  const pct = t.t > 0 ? Math.min(100, Math.round((t.v / t.t) * 100)) : 0;
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-gray-900 truncate">{t.n}</span>
                        <span className="font-extrabold text-emerald-700 tabular-nums">{pct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-600 tabular-nums">
                        <span>{formatRupiah(t.v)}</span>
                        <span>Target: {formatRupiah(t.t)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/target"
            className="min-h-[44px] w-full py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800 flex items-center justify-center gap-1.5"
          >
            <TargetIcon className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>Tambah Target Tabungan</span>
          </Link>
        </div>
      </section>

      {/* D. GRAFIK ARUS KEUANGAN, COST RADAR (TERPISAH), & RIWAYAT TRANSAKSI */}
      <section aria-label="Grafik, Cost Radar, dan riwayat transaksi" className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Grafik Arus Keuangan */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                  Grafik Arus Keuangan
                </h2>
                <p className="text-xs text-gray-600">Komparasi pemasukan vs pengeluaran</p>
              </div>
              <div className="bg-gray-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold">
                {(['7 Hari', '30 Hari', 'Semester Ini'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setChartRange(r)}
                    className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg transition-colors ${
                      chartRange === r
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-gray-700 hover:text-gray-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {!hasData ? (
              <div className="h-44 rounded-xl bg-gray-50 border border-dashed border-gray-300 flex flex-col items-center justify-center p-4 text-center space-y-1.5">
                <p className="text-sm font-bold text-gray-900">Belum ada data transaksi</p>
                <p className="text-xs text-gray-600">
                  Grafik pemasukan dan pengeluaran akan muncul setelah Anda mencatat transaksi pertama.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-gray-700 tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" aria-hidden="true" />
                      Pemasukan: <strong>{formatRupiah(incomeMonth)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-gray-700 tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-200 inline-block" aria-hidden="true" />
                      Pengeluaran: <strong>{formatRupiah(expenseMonth)}</strong>
                    </span>
                  </div>
                  <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full tabular-nums">
                    Rasio Tabungan: {savingRatioPct}%
                  </span>
                </div>

                <div className="h-44 pt-4 pb-2 flex items-end gap-2 sm:gap-3 border-b border-gray-100">
                  {chartSeries.map((s, idx) => {
                    const inH = Math.max(6, Math.round((s.inAmt / maxChartVal) * 100));
                    const outH = Math.max(6, Math.round((s.outAmt / maxChartVal) * 100));
                    return (
                      <div key={idx} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1.5">
                        <div className="flex items-end gap-1 h-full w-full justify-center">
                          <div
                            className="w-3.5 sm:w-5 rounded-t-md bg-emerald-600 transition-all"
                            style={{ height: `${inH}%` }}
                            title={`Pemasukan ${s.label}: ${formatRupiah(s.inAmt)}`}
                          />
                          <div
                            className="w-3.5 sm:w-5 rounded-t-md bg-emerald-200 transition-all"
                            style={{ height: `${outH}%` }}
                            title={`Pengeluaran ${s.label}: ${formatRupiah(s.outAmt)}`}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-gray-600 truncate max-w-full">
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                  <span>Pantau pengeluaran jajan agar target tabungan tetap terjaga.</span>
                  <Link
                    href="/laporan"
                    className="min-h-[44px] sm:min-h-0 font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Unduh Rekap PDF</span>
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Cost Radar (Terpisah) + Kartu Rekomendasi Makan Hemat (Terpisah) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Kartu 1: Peringatan Pengeluaran Boros (Cost Radar) */}
            <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                    <Radar className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-gray-900">Cost Radar</h2>
                    <p className="text-xs text-gray-600">
                      Cost Radar mendeteksi lonjakan belanja atau transaksi kecil berulang dalam 7 hari terakhir.
                    </p>
                  </div>
                </div>
              </div>

              {tx.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 flex items-start gap-2.5 text-xs">
                  <MinusCircle className="w-4 h-4 text-gray-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-gray-900">Belum ada data</p>
                    <p className="text-gray-600">
                      Catat minimal satu transaksi pengeluaran agar Cost Radar bisa memantau pola belanja Anda.
                    </p>
                  </div>
                </div>
              ) : radarSignals.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-start gap-2.5 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-emerald-900">Tidak ada lonjakan boros</p>
                    <p className="text-emerald-800">
                      Pengeluaran 7 hari terakhir masih terkendali dan sesuai pola wajar.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {radarSignals.slice(0, 2).map((sig, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                        sig.severity === 'danger'
                          ? 'bg-red-50 border-red-200 text-red-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-bold">{sig.categoryName}</p>
                        <p>{sig.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Kartu 2: Rekomendasi Tempat Makan Hemat (Terpisah dari Peringatan Boros) */}
            <div className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-gray-900">
                    Rekomendasi Tempat Makan Hemat
                  </h2>
                  <p className="text-xs text-gray-600">
                    Cari tempat makan terdekat, menu harga pelajar, dan resep hemat sesuai sisa jatah hari ini.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenRadarTab}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <span>Buka Rekomendasi Makan Hemat</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Riwayat Transaksi Terbaru */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                Riwayat Transaksi Terbaru
              </h2>
              <p className="text-xs text-gray-600">
                Catatan pemasukan dan pengeluaran terbaru Anda
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 text-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-3" aria-hidden="true" />
                <input
                  type="text"
                  value={txSearch}
                  onChange={(e) => {
                    setTxSearch(e.target.value);
                    setTxPage(1);
                  }}
                  placeholder="Cari transaksi..."
                  className="w-full sm:w-48 min-h-[44px] pl-9 pr-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
              </div>
              <select
                value={txTypeFilter}
                onChange={(e) => {
                  setTxTypeFilter(e.target.value as 'all' | 'in' | 'out');
                  setTxPage(1);
                }}
                aria-label="Filter tipe transaksi"
                className="min-h-[44px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
              >
                <option value="all">Semua Tipe</option>
                <option value="out">Pengeluaran</option>
                <option value="in">Pemasukan</option>
              </select>
            </div>
          </div>

          {pagedTx.length === 0 ? (
            <div className="py-8 px-4 rounded-xl bg-gray-50 border border-dashed border-gray-300 text-center space-y-2">
              <p className="text-sm font-bold text-gray-900">Belum ada data transaksi</p>
              <p className="text-xs text-gray-600">
                Klik tombol &ldquo;Tambah Transaksi&rdquo; untuk mulai mencatat pengeluaran atau pemasukan Anda.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards (1 kolom, tanpa scroll horizontal) */}
              <div className="sm:hidden space-y-2.5">
                {pagedTx.map((t) => {
                  const cat =
                    t.type === 'in'
                      ? incCats.find((c) => c.id === t.c)
                      : cats.find((c) => c.id === t.c);
                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-white border border-gray-200 text-emerald-700 inline-flex items-center justify-center flex-shrink-0">
                          <CategoryIcon categoryId={t.c} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate">{t.n}</p>
                          <p className="text-xs text-gray-600 truncate">
                            {cat?.n || t.c} • {t.d}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-extrabold tabular-nums flex-shrink-0 ${
                          t.type === 'in' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {t.type === 'in' ? '+' : '-'}
                        {formatRupiah(t.a)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Tablet / Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase">
                      <th className="py-2.5 pr-3">Transaksi</th>
                      <th className="py-2.5 pr-3">Kategori</th>
                      <th className="py-2.5 pr-3">Tanggal</th>
                      <th className="py-2.5 pr-3">Nominal</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pagedTx.map((t) => {
                      const cat =
                        t.type === 'in'
                          ? incCats.find((c) => c.id === t.c)
                          : cats.find((c) => c.id === t.c);
                      return (
                        <tr key={t.id} className="hover:bg-gray-50">
                          <td className="py-3 pr-3 font-bold text-gray-900">{t.n}</td>
                          <td className="py-3 pr-3">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-800 font-semibold">
                              <CategoryIcon categoryId={t.c} className="w-3.5 h-3.5 text-emerald-700" />
                              <span>{cat?.n || t.c}</span>
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-gray-600">{t.d}</td>
                          <td
                            className={`py-3 pr-3 font-extrabold tabular-nums ${
                              t.type === 'in' ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {t.type === 'in' ? '+' : '-'}
                            {formatRupiah(t.a)}
                          </td>
                          <td className="py-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Tercatat</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 pt-1">
            <span>
              Menampilkan {pagedTx.length} dari {filteredTx.length} transaksi
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 border border-gray-300 rounded-xl font-semibold text-gray-800 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="px-2 font-semibold text-gray-700">
                Hal {txPage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={txPage >= totalPages}
                onClick={() => setTxPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 border border-gray-300 rounded-xl font-semibold text-gray-800 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Tambah Transaksi Pelajar */}
      {showTxModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setShowTxModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Catat Transaksi Pelajar</h3>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                aria-label="Tutup modal transaksi"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTx} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('out');
                    setTxCat(cats[0]?.id || 'makan');
                  }}
                  className={`min-h-[44px] py-2 rounded-xl font-bold border ${
                    txType === 'out'
                      ? 'bg-red-50 border-red-400 text-red-800'
                      : 'border-gray-200 text-gray-700'
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('in');
                    setTxCat(incCats[0]?.id || 'kiriman');
                  }}
                  className={`min-h-[44px] py-2 rounded-xl font-bold border ${
                    txType === 'in'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'border-gray-200 text-gray-700'
                  }`}
                >
                  Pemasukan
                </button>
              </div>
              <div>
                <label className="block font-semibold text-gray-800 mb-1">Keterangan</label>
                <input
                  type="text"
                  placeholder="Contoh: Makan Siang Warteg / Kiriman Ortu"
                  value={txName}
                  onChange={(e) => setTxName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-800 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm font-bold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-800 mb-1">Kategori</label>
                  <select
                    value={txCat}
                    onChange={(e) => setTxCat(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm"
                  >
                    {(txType === 'in' ? incCats : cats).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl inline-flex items-center justify-center gap-1.5 text-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Transaksi</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
