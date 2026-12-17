'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import type { Category, IncCategory, Target, Transaction } from '@/hooks/useDompetku';
import type { DailyLimitResult } from '@/lib/finance/daily-limit';
import type { RadarSignal } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import CategoryIcon from '@/components/CategoryIcon';
import {
  MotionButton,
  MotionCard,
  MotionChartBar,
  MotionProgressBar,
  MotionStaggerGroup,
  MotionStaggerItem,
  SAKU_EASE,
} from '@/components/ui/MotionPrimitives';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Download,
  MinusCircle,
  PieChart,
  Plus,
  Radar,
  Search,
  SlidersHorizontal,
  Sparkles,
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

  // Konfigurasi tampilan status batas harian (ikon + label)
  const heroStatusMeta = !hasData
    ? {
        label: 'Belum ada data',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        Icon: MinusCircle,
      }
    : dailyLimit.status === 'aman'
    ? {
        label: 'Aman',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
        Icon: AlertOctagon,
      };
  const HeroStatusIcon = heroStatusMeta.Icon;

  return (
    <div className="space-y-6">
      {/* A. KARTU UTAMA: BATAS BELANJA HARI INI + KARTU FINANSIAL MODERN */}
      <MotionCard
        hoverLift={false}
        aria-label="Batas belanja hari ini"
        className="rounded-3xl p-5 sm:p-6 overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Kiri: Batas Belanja Hari Ini (5-detik clarity) */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hari Ini Boleh Belanja Berapa?</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${heroStatusMeta.badgeClass}`}
              >
                <HeroStatusIcon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                <span>{heroStatusMeta.label}</span>
              </span>
            </div>

            {!hasData ? (
              <div className="space-y-1.5">
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Belum ada data
                </p>
                <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
                  Isi uang saku bulanan dan tanggal kiriman agar SakuKOEH dapat menghitung batas belanja aman per hari Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums tracking-tight">
                    {formatRupiah(dailyLimit.batasHarian)}
                  </p>
                  <span className="text-sm font-semibold text-slate-500">/ hari</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Sisa hari ini:{' '}
                  <strong className="text-emerald-600 tabular-nums">{formatRupiah(todayRemaining)}</strong>
                  {' • '}Terpakai:{' '}
                  <strong className="text-slate-900 tabular-nums">{formatRupiah(spentToday)}</strong>
                  {' • '}Siklus tgl {allowanceDay} ({dailyLimit.sisaHari} hari lagi)
                </p>
                {unpaidFixedCosts > 0 && (
                  <p className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-xl px-3 py-1.5 inline-block tabular-nums">
                    Sudah menyisihkan biaya tetap kos &amp; internet sebesar {formatRupiah(unpaidFixedCosts)}.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              {!hasData && (
                <MotionButton
                  type="button"
                  onClick={onOpenOnboarding}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-bold transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  <span>Isi Data Awal</span>
                </MotionButton>
              )}
              <MotionButton
                type="button"
                onClick={() => setShowTxModal(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-sm font-bold shadow-md shadow-indigo-500/20"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Transaksi</span>
              </MotionButton>
            </div>

            {hasData && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-medium">Pemakaian batas harian ({todayUsedPct}%)</span>
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="min-h-[44px] sm:min-h-0 py-1 font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Atur uang saku &amp; biaya tetap</span>
                  </button>
                </div>
                <MotionProgressBar
                  percent={todayUsedPct}
                  className="h-2.5"
                  barClassName={
                    todayUsedPct >= 90
                      ? 'bg-gradient-to-r from-red-500 to-rose-500'
                      : todayUsedPct >= 75
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]'
                  }
                />
                <p className="text-xs text-slate-500">{dailyLimit.pesanStatus}</p>
              </div>
            )}
          </div>

          {/* Kanan: Kartu Finansial Virtual SakuKOEH */}
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2, ease: SAKU_EASE }}
            className="lg:col-span-5 rounded-3xl p-5 text-white bg-gradient-to-br from-[#6366F1] via-[#7C3AED] to-[#8B5CF6] shadow-lg shadow-indigo-500/25 relative overflow-hidden"
          >
            <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 blur-xl pointer-events-none" />
            <div className="absolute -left-6 -bottom-10 w-28 h-28 rounded-full bg-emerald-400/20 blur-xl pointer-events-none" />

            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>Kartu Pelajar SakuKOEH</span>
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm">
                  Siklus Tgl {allowanceDay}
                </span>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
                  Saldo Tersedia Saat Ini
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5">
                  {hasData ? formatRupiah(currentBalance) : 'Belum ada data'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/20 text-xs">
                <div>
                  <p className="text-white/75 text-[11px]">Dana Fleksibel</p>
                  <p className="font-bold tabular-nums mt-0.5">
                    {hasData ? formatRupiah(dailyLimit.danaFleksibel) : 'Rp 0'}
                  </p>
                </div>
                <div>
                  <p className="text-white/75 text-[11px]">Rasio Tabungan</p>
                  <p className="font-bold tabular-nums mt-0.5 text-emerald-200">
                    {hasData ? `${savingRatioPct}%` : '-'}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </MotionCard>

      {/* B. RINGKASAN 4 KARTU KPI (STAGGERED + HOVER LIFT) */}
      <MotionStaggerGroup
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        delay={0.04}
      >
        <MotionStaggerItem>
          <MotionCard className="p-5 space-y-2 h-full">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Saldo Aktif</span>
              <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 inline-flex items-center justify-center">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {hasData ? formatRupiah(currentBalance) : 'Belum ada data'}
            </p>
            <p className="text-xs text-slate-500">
              {hasData ? 'Rekening & uang tunai tersedia' : 'Isi uang saku awal untuk mulai'}
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-5 space-y-2 h-full">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Pemasukan</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-[#10B981] inline-flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-[#10B981] tabular-nums">
              {hasData ? formatRupiah(incomeMonth) : 'Belum ada data'}
            </p>
            <p className="text-xs text-slate-500">Kiriman, part-time &amp; beasiswa</p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-5 space-y-2 h-full">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Pengeluaran</span>
              <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 inline-flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {hasData ? formatRupiah(expenseMonth) : 'Belum ada data'}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {hasData
                ? incomeMonth > 0
                  ? `${expenseRatioPct}% dari pemasukan`
                  : 'Total belanja periode ini'
                : 'Belum ada transaksi tercatat'}
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-5 space-y-2 h-full">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Sisa Anggaran</span>
              <span className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 inline-flex items-center justify-center">
                <PieChart className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            {!hasData || !hasBudgetSet ? (
              <>
                <p className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  Belum ada data
                </p>
                <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                  <MinusCircle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                  <span>Atur kuota kategori di Budget</span>
                </p>
              </>
            ) : (
              <>
                <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatRupiah(sisaAnggaran)}
                </p>
                <p
                  className={`text-xs font-semibold inline-flex items-center gap-1 ${
                    sisaAnggaran > 0 ? 'text-[#10B981]' : 'text-red-600'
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
          </MotionCard>
        </MotionStaggerItem>
      </MotionStaggerGroup>

      {/* C. ANGGARAN PER KATEGORI & TARGET TABUNGAN */}
      <section aria-label="Anggaran per kategori dan target tabungan" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <MotionCard hoverLift={false} className="lg:col-span-8 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Anggaran per Kategori
              </h2>
              <p className="text-xs text-slate-500">
                Kuota pengeluaran bulanan pelajar (Makan, Kos, Transportasi &amp; lainnya)
              </p>
            </div>
            <Link
              href="/budget"
              className="min-h-[44px] inline-flex items-center px-3.5 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 rounded-xl hover:bg-indigo-100 tabular-nums"
            >
              Atur Budget ({formatRupiah(totalBudget)})
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {categoryStats.map((c) => {
              const isOver = c.b > 0 && c.spent > c.b;
              const isNear = c.b > 0 && !isOver && c.pct >= 85;
              return (
                <motion.div
                  key={c.id}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.18 }}
                  className="p-3.5 rounded-2xl border border-slate-200/80 bg-[#F8F9FC] space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-slate-900 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-white text-indigo-600 border border-slate-200/80 shadow-sm inline-flex items-center justify-center flex-shrink-0">
                        <CategoryIcon categoryId={c.id} className="w-4 h-4" />
                      </span>
                      <span className="truncate">{c.n}</span>
                    </span>
                    <span
                      className={`font-extrabold tabular-nums flex-shrink-0 ${
                        c.b === 0
                          ? 'text-slate-500'
                          : isOver
                          ? 'text-red-600'
                          : isNear
                          ? 'text-amber-600'
                          : 'text-[#10B981]'
                      }`}
                    >
                      {c.b > 0 ? `${c.pct}%` : 'Belum diatur'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{c.s}</p>
                  <MotionProgressBar
                    percent={c.pct}
                    className="h-2 bg-slate-200/70"
                    barClassName={
                      isOver
                        ? 'bg-red-600'
                        : isNear
                        ? 'bg-amber-500'
                        : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]'
                    }
                  />
                  <p className="text-xs text-slate-600 tabular-nums">
                    <strong className="text-slate-900">{formatRupiah(c.spent)}</strong>
                    {' / '}
                    {c.b > 0 ? formatRupiah(c.b) : 'Rp 0'}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </MotionCard>

        {/* Target Tabungan */}
        <MotionCard className="lg:col-span-4 rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Target Tabungan
              </h2>
              <Link
                href="/target"
                className="min-h-[44px] inline-flex items-center px-2.5 text-xs font-bold text-indigo-600 hover:underline"
              >
                Kelola
              </Link>
            </div>
            {targets.length === 0 ? (
              <div className="text-xs text-slate-700 bg-[#F8F9FC] border border-slate-200/80 p-4 rounded-2xl text-center space-y-1.5">
                <p className="font-bold text-slate-900">Belum ada data target</p>
                <p className="text-slate-500">
                  Buat target dana darurat, laptop, atau kebutuhan kuliah Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {targets.slice(0, 3).map((t, idx) => {
                  const pct = t.t > 0 ? Math.min(100, Math.round((t.v / t.t) * 100)) : 0;
                  return (
                    <div key={idx} className="p-3.5 rounded-2xl bg-[#F8F9FC] border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">{t.n}</span>
                        <span className="font-extrabold text-indigo-600 tabular-nums">{pct}%</span>
                      </div>
                      <MotionProgressBar percent={pct} className="h-2 bg-slate-200/70" />
                      <div className="flex justify-between text-xs text-slate-500 tabular-nums">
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
            className="min-h-[44px] w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
          >
            <TargetIcon className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Tambah Target Tabungan</span>
          </Link>
        </MotionCard>
      </section>

      {/* D. GRAFIK ARUS KEUANGAN, COST RADAR (TERPISAH), & RIWAYAT TRANSAKSI */}
      <section aria-label="Grafik, Cost Radar, dan riwayat transaksi" className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Grafik Arus Keuangan */}
          <MotionCard hoverLift={false} className="lg:col-span-7 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Grafik Arus Keuangan
                </h2>
                <p className="text-xs text-slate-500">Komparasi pemasukan vs pengeluaran</p>
              </div>
              <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold">
                {(['7 Hari', '30 Hari', 'Semester Ini'] as const).map((r) => (
                  <MotionButton
                    key={r}
                    type="button"
                    onClick={() => setChartRange(r)}
                    className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg transition-all ${
                      chartRange === r
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r}
                  </MotionButton>
                ))}
              </div>
            </div>

            {!hasData ? (
              <div className="h-44 rounded-2xl bg-[#F8F9FC] border border-dashed border-slate-300 flex flex-col items-center justify-center p-4 text-center space-y-1.5">
                <p className="text-sm font-bold text-slate-900">Belum ada data transaksi</p>
                <p className="text-xs text-slate-500">
                  Grafik pemasukan dan pengeluaran akan muncul setelah Anda mencatat transaksi pertama.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#6366F1] inline-block" aria-hidden="true" />
                      Pemasukan: <strong>{formatRupiah(incomeMonth)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-700 tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981] inline-block" aria-hidden="true" />
                      Pengeluaran: <strong>{formatRupiah(expenseMonth)}</strong>
                    </span>
                  </div>
                  <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full tabular-nums">
                    Rasio Tabungan: {savingRatioPct}%
                  </span>
                </div>

                <div className="h-44 pt-4 pb-2 flex items-end gap-2 sm:gap-3 border-b border-slate-100">
                  {chartSeries.map((s, idx) => {
                    const inH = Math.max(6, Math.round((s.inAmt / maxChartVal) * 100));
                    const outH = Math.max(6, Math.round((s.outAmt / maxChartVal) * 100));
                    return (
                      <div key={`${chartRange}-${s.label}-${idx}`} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1.5">
                        <div className="flex items-end gap-1.5 h-full w-full justify-center">
                          <MotionChartBar
                            percent={inH}
                            delay={idx * 0.04}
                            className="w-3.5 sm:w-5 rounded-t-lg bg-gradient-to-t from-[#6366F1] to-[#8B5CF6]"
                            title={`Pemasukan ${s.label}: ${formatRupiah(s.inAmt)}`}
                          />
                          <MotionChartBar
                            percent={outH}
                            delay={idx * 0.04 + 0.05}
                            className="w-3.5 sm:w-5 rounded-t-lg bg-gradient-to-t from-emerald-500 to-teal-400"
                            title={`Pengeluaran ${s.label}: ${formatRupiah(s.outAmt)}`}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 truncate max-w-full">
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Pantau pengeluaran jajan agar target tabungan tetap terjaga.</span>
                  <Link
                    href="/laporan"
                    className="min-h-[44px] sm:min-h-0 font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Unduh Rekap PDF</span>
                  </Link>
                </div>
              </>
            )}
          </MotionCard>

          {/* Cost Radar (Terpisah) + Kartu Rekomendasi Makan Hemat (Terpisah) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <MotionCard className="rounded-3xl p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Radar className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Cost Radar</h2>
                  <p className="text-xs text-slate-500">
                    Cost Radar mendeteksi lonjakan belanja atau transaksi kecil berulang dalam 7 hari terakhir.
                  </p>
                </div>
              </div>

              {tx.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-3.5 flex items-start gap-2.5 text-xs">
                  <MinusCircle className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">Belum ada data</p>
                    <p className="text-slate-600">
                      Catat minimal satu transaksi pengeluaran agar Cost Radar bisa memantau pola belanja Anda.
                    </p>
                  </div>
                </div>
              ) : radarSignals.length === 0 ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-2.5 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] flex-shrink-0 mt-0.5" aria-hidden="true" />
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
                      className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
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
            </MotionCard>

            <MotionCard className="rounded-3xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Rekomendasi Tempat Makan Hemat
                  </h2>
                  <p className="text-xs text-slate-600">
                    Cari tempat makan terdekat (Mapbox), menu harga pelajar, dan resep hemat sesuai sisa jatah hari ini.
                  </p>
                </div>
              </div>
              <MotionButton
                type="button"
                onClick={onOpenRadarTab}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-500/20"
              >
                <span>Buka Rekomendasi Makan Hemat</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MotionButton>
            </MotionCard>
          </div>
        </div>

        {/* Riwayat Transaksi Terbaru */}
        <MotionCard hoverLift={false} className="rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Riwayat Transaksi Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                Catatan pemasukan dan pengeluaran terbaru Anda
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 text-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
                <input
                  type="text"
                  value={txSearch}
                  onChange={(e) => {
                    setTxSearch(e.target.value);
                    setTxPage(1);
                  }}
                  placeholder="Cari transaksi..."
                  className="w-full sm:w-48 min-h-[44px] pl-9 pr-3 py-2 bg-[#F8F9FC] focus:bg-white text-slate-900 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <select
                value={txTypeFilter}
                onChange={(e) => {
                  setTxTypeFilter(e.target.value as 'all' | 'in' | 'out');
                  setTxPage(1);
                }}
                aria-label="Filter tipe transaksi"
                className="min-h-[44px] px-3 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl font-medium"
              >
                <option value="all">Semua Tipe</option>
                <option value="out">Pengeluaran</option>
                <option value="in">Pemasukan</option>
              </select>
            </div>
          </div>

          {pagedTx.length === 0 ? (
            <div className="py-8 px-4 rounded-2xl bg-[#F8F9FC] border border-dashed border-slate-300 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900">Belum ada data transaksi</p>
              <p className="text-xs text-slate-500">
                Klik tombol &ldquo;Tambah Transaksi&rdquo; untuk mulai mencatat pengeluaran atau pemasukan Anda.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="sm:hidden space-y-2.5">
                {pagedTx.map((t) => {
                  const cat =
                    t.type === 'in'
                      ? incCats.find((c) => c.id === t.c)
                      : cats.find((c) => c.id === t.c);
                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-2xl border border-slate-200/80 bg-[#F8F9FC] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-indigo-600 inline-flex items-center justify-center flex-shrink-0">
                          <CategoryIcon categoryId={t.c} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{t.n}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {cat?.n || t.c} • {t.d}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-extrabold tabular-nums flex-shrink-0 ${
                          t.type === 'in' ? 'text-[#10B981]' : 'text-red-600'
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
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 pr-3">Transaksi</th>
                      <th className="py-2.5 pr-3">Kategori</th>
                      <th className="py-2.5 pr-3">Tanggal</th>
                      <th className="py-2.5 pr-3">Nominal</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedTx.map((t) => {
                      const cat =
                        t.type === 'in'
                          ? incCats.find((c) => c.id === t.c)
                          : cats.find((c) => c.id === t.c);
                      return (
                        <tr key={t.id} className="hover:bg-[#F8F9FC] transition-colors">
                          <td className="py-3 pr-3 font-bold text-slate-900">{t.n}</td>
                          <td className="py-3 pr-3">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                              <CategoryIcon categoryId={t.c} className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{cat?.n || t.c}</span>
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-slate-500">{t.d}</td>
                          <td
                            className={`py-3 pr-3 font-extrabold tabular-nums ${
                              t.type === 'in' ? 'text-[#10B981]' : 'text-red-600'
                            }`}
                          >
                            {t.type === 'in' ? '+' : '-'}
                            {formatRupiah(t.a)}
                          </td>
                          <td className="py-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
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

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
            <span>
              Menampilkan {pagedTx.length} dari {filteredTx.length} transaksi
            </span>
            <div className="flex items-center gap-1.5">
              <MotionButton
                type="button"
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 border border-slate-200 rounded-xl font-semibold text-slate-700 disabled:opacity-40"
              >
                Sebelumnya
              </MotionButton>
              <span className="px-2 font-semibold text-slate-700 tabular-nums">
                Hal {txPage}/{totalPages}
              </span>
              <MotionButton
                type="button"
                disabled={txPage >= totalPages}
                onClick={() => setTxPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 border border-slate-200 rounded-xl font-semibold text-slate-700 disabled:opacity-40"
              >
                Berikutnya
              </MotionButton>
            </div>
          </div>
        </MotionCard>
      </section>

      {/* Modal Tambah Transaksi Pelajar */}
      <AnimatePresence>
        {showTxModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowTxModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.22, ease: SAKU_EASE }}
              className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">Catat Transaksi Pelajar</h3>
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  aria-label="Tutup modal transaksi"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveTx} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <MotionButton
                    type="button"
                    onClick={() => {
                      setTxType('out');
                      setTxCat(cats[0]?.id || 'makan');
                    }}
                    className={`min-h-[44px] py-2 rounded-xl font-bold border ${
                      txType === 'out'
                        ? 'bg-red-50 border-red-300 text-red-700'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Pengeluaran
                  </MotionButton>
                  <MotionButton
                    type="button"
                    onClick={() => {
                      setTxType('in');
                      setTxCat(incCats[0]?.id || 'kiriman');
                    }}
                    className={`min-h-[44px] py-2 rounded-xl font-bold border ${
                      txType === 'in'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Pemasukan
                  </MotionButton>
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Keterangan</label>
                  <input
                    type="text"
                    placeholder="Contoh: Makan Siang Warteg / Kiriman Ortu"
                    value={txName}
                    onChange={(e) => setTxName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl text-sm"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">Nominal (Rp)</label>
                    <input
                      type="number"
                      min="1"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl text-sm font-bold tabular-nums"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">Kategori</label>
                    <select
                      value={txCat}
                      onChange={(e) => setTxCat(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl text-sm"
                    >
                      {(txType === 'in' ? incCats : cats).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <MotionButton
                  type="submit"
                  className="min-h-[44px] w-full py-2.5 bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white font-bold rounded-xl inline-flex items-center justify-center gap-1.5 text-sm shadow-md shadow-indigo-500/20"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Transaksi</span>
                </MotionButton>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
