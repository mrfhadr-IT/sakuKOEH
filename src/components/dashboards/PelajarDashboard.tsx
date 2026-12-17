'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useDompetku } from '@/hooks/useDompetku';
import { hitungBatasHarian } from '@/lib/finance/daily-limit';
import { analyzeCostRadar } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import { getJakartaDateParts } from '@/lib/finance/engine';
import CoreOverview from './CoreOverview';
import CostRadarFoodPanel from './CostRadarFoodPanel';
import PelajarStitchSuite from './PelajarStitchSuite';
import PelajarOnboardingWizard from './PelajarOnboardingWizard';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { AnimatePresence, motion } from 'framer-motion';
import { MotionButton, MotionCard, SAKU_EASE } from '@/components/ui/MotionPrimitives';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  LayoutGrid,
  MinusCircle,
  Plus,
  Radar,
  SlidersHorizontal,
  Trash2,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';

interface SplitMember {
  id: string;
  name: string;
  paid: boolean;
}

export default function PelajarDashboard() {
  const {
    S,
    tx,
    cats,
    incCats,
    targets,
    todayKey,
    hydrated,
    addTransaction,
    deleteTransaction,
    addCategory,
    deleteCategory,
    setCategoryBudget,
    updateAlok,
    sum,
    isIn,
  } = useDompetku('pelajar');

  // ── Pengisian Awal & Biaya Tetap (Kos + Internet) ──
  const [allowanceDay, setAllowanceDay] = useState(1);
  const [kosCost, setKosCost] = useState(0);
  const [internetCost, setInternetCost] = useState(0);
  const [onboardingDismissed, setOnboardingDismissed] = useState(true);
  const [forceOnboarding, setForceOnboarding] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedDay = localStorage.getItem('sakukita.pelajar.allowance_day');
        if (savedDay) setAllowanceDay(Math.min(28, Math.max(1, Number(savedDay) || 1)));

        const savedFixed = localStorage.getItem('sakukita.pelajar.fixed_costs');
        if (savedFixed) {
          const parsed = JSON.parse(savedFixed) as { kos?: number; internet?: number };
          setKosCost(Math.max(0, Number(parsed.kos) || 0));
          setInternetCost(Math.max(0, Number(parsed.internet) || 0));
        }

        const done = localStorage.getItem('sakukita.pelajar.onboarding_done');
        setOnboardingDismissed(done === '1');
      } catch {
        setOnboardingDismissed(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const updateAllowanceDay = (day: number) => {
    const clean = Math.min(28, Math.max(1, day || 1));
    setAllowanceDay(clean);
    localStorage.setItem('sakukita.pelajar.allowance_day', String(clean));
  };

  const incomeMonth = sum(tx.filter(isIn));
  const expenseMonth = sum(tx.filter((t) => !isIn(t)));
  const currentBalance = Math.max(0, S.alok + incomeMonth - expenseMonth);
  const hasFinancialData =
    S.alok > 0 || tx.length > 0 || incomeMonth > 0 || expenseMonth > 0;

  const jakarta = getJakartaDateParts();
  const [yStr, mStr] = jakarta.monthKey.split('-');
  const prevDate = new Date(Number(yStr), Number(mStr) - 2, 1);
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const kosSpentThisMonth = useMemo(
    () =>
      tx
        .filter((t) => !isIn(t) && t.c === 'kos' && t.d.startsWith(jakarta.monthKey))
        .reduce((s, t) => s + t.a, 0),
    [tx, isIn, jakarta.monthKey]
  );

  const totalFixedMonthly = kosCost + internetCost;
  const unpaidFixedCosts = Math.max(0, totalFixedMonthly - kosSpentThisMonth);

  const plannedSaving = targets.reduce(
    (s, t) => s + Math.max(0, Math.round((t.t - t.v) / 6)),
    0
  );

  const dailyLimit = useMemo(
    () =>
      hitungBatasHarian({
        sisaUang: currentBalance,
        tanggalKiriman: allowanceDay,
        kewajibanBelumDibayar: unpaidFixedCosts,
        alokasiTabungan: plannedSaving,
        pengeluaranAktual: expenseMonth,
      }),
    [currentBalance, allowanceDay, unpaidFixedCosts, plannedSaving, expenseMonth]
  );

  // ── Cost Radar (perbandingan bulan lalu & kategori) ──
  const radarSignals = useMemo(() => {
    const toRadar = (arr: typeof tx) =>
      arr
        .filter((t) => !isIn(t))
        .map((t) => ({
          id: t.id,
          categoryId: t.c,
          categoryName: cats.find((c) => c.id === t.c)?.n ?? t.c,
          amount: t.a,
          transactionDate: t.d,
        }));

    const thisMonthTx = toRadar(tx.filter((t) => t.d.startsWith(jakarta.monthKey)));
    const lastMonthTx = toRadar(tx.filter((t) => t.d.startsWith(prevMonthKey)));
    const totalBudget = cats.reduce((s, c) => s + c.b, 0);

    return analyzeCostRadar(thisMonthTx, lastMonthTx, {
      categories: cats.map((c) => ({ id: c.id, name: c.n, budget: c.b })),
      periodProgress: jakarta.day / Math.max(1, jakarta.daysInMonth),
      totalBudget,
    });
  }, [tx, cats, isIn, jakarta.monthKey, jakarta.day, jakarta.daysInMonth, prevMonthKey]);

  const spentToday = useMemo(
    () =>
      tx
        .filter((t) => !isIn(t) && t.d === jakarta.dateKey)
        .reduce((s, t) => s + t.a, 0),
    [tx, isIn, jakarta.dateKey]
  );

  // ── Split Bill Teman ──
  const [billTitle, setBillTitle] = useState('Patungan Makan');
  const [billTotal, setBillTotal] = useState(0);
  const [members, setMembers] = useState<SplitMember[]>([
    { id: '1', name: 'Saya', paid: true },
  ]);
  const [newMember, setNewMember] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem('sakukita.pelajar.splitbill');
        if (saved) {
          const p = JSON.parse(saved);
          if (typeof p.billTitle === 'string') setBillTitle(p.billTitle);
          if (typeof p.billTotal === 'number') setBillTotal(p.billTotal);
          if (Array.isArray(p.members)) setMembers(p.members);
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const persistSplit = (nextTitle: string, nextTotal: number, nextMembers: SplitMember[]) => {
    localStorage.setItem(
      'sakukita.pelajar.splitbill',
      JSON.stringify({ billTitle: nextTitle, billTotal: nextTotal, members: nextMembers })
    );
  };

  const addMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.trim()) return;
    const next = [...members, { id: Date.now().toString(), name: newMember.trim(), paid: false }];
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
    setNewMember('');
  };

  const toggleMemberPaid = (id: string) => {
    const next = members.map((m) => (m.id === id ? { ...m, paid: !m.paid } : m));
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    const next = members.filter((m) => m.id !== id);
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
  };

  const perPerson = members.length > 0 && billTotal > 0 ? Math.ceil(billTotal / members.length) : 0;

  const handleOnboardingComplete = (data: {
    allowance: number;
    allowanceDay: number;
    kosCost: number;
    internetCost: number;
  }) => {
    updateAlok(data.allowance);
    updateAllowanceDay(data.allowanceDay);
    setKosCost(data.kosCost);
    setInternetCost(data.internetCost);
    localStorage.setItem(
      'sakukita.pelajar.fixed_costs',
      JSON.stringify({ kos: data.kosCost, internet: data.internetCost })
    );
    const totalFixed = data.kosCost + data.internetCost;
    if (totalFixed > 0) {
      setCategoryBudget('kos', totalFixed);
    }
    localStorage.setItem('sakukita.pelajar.onboarding_done', '1');
    setOnboardingDismissed(true);
    setForceOnboarding(false);
  };

  const handleSkipOnboarding = () => {
    localStorage.setItem('sakukita.pelajar.onboarding_done', '1');
    setOnboardingDismissed(true);
    setForceOnboarding(false);
  };

  const showOnboarding =
    hydrated && (forceOnboarding || (!hasFinancialData && !onboardingDismissed));

  const statusMeta = !hasFinancialData
    ? {
        cls: 'bg-gray-50 text-gray-800 border-gray-300',
        label: 'Belum ada data',
        Icon: MinusCircle,
      }
    : dailyLimit.status === 'aman'
    ? {
        cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        label: 'Aman',
        Icon: CheckCircle2,
      }
    : dailyLimit.status === 'hati-hati'
    ? {
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        label: 'Waspada',
        Icon: AlertTriangle,
      }
    : {
        cls: 'bg-red-50 text-red-800 border-red-200',
        label: 'Kritis',
        Icon: AlertOctagon,
      };
  const StatusIcon = statusMeta.Icon;

  type PelajarSection = 'ringkasan' | 'radar' | 'keuangan' | 'semua';
  const [activeSection, setActiveSection] = useState<PelajarSection>('ringkasan');
  const [txModalOpen, setTxModalOpen] = useState(false);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header Mode Pelajar */}
      <MotionCard hoverLift={false} className="rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-3 py-1 rounded-full">
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mode Pelajar • SakuKOEH</span>
            </span>
            <Link
              href="/pilih-kategori"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center text-xs font-semibold text-slate-600 hover:text-indigo-700 underline px-1"
            >
              Ganti Mode
            </Link>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Keuangan Anak Kos &amp; Pelajar
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Cek batas belanja harian Anda dalam sekejap dan catat pengeluaran dengan cepat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <MotionButton
            type="button"
            onClick={() => {
              setActiveSection('radar');
              setTimeout(() => {
                document.getElementById('pelajar-splitbill')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <Users className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Split Bill</span>
          </MotionButton>
          <MotionButton
            type="button"
            onClick={() => {
              if (activeSection !== 'ringkasan' && activeSection !== 'semua') {
                setActiveSection('ringkasan');
              }
              setTxModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold shadow-md shadow-indigo-500/20"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Transaksi</span>
          </MotionButton>
        </div>
      </MotionCard>

      {/* Wizard Pengisian Awal 3 Langkah */}
      {showOnboarding && (
        <PelajarOnboardingWizard
          initialAllowance={S.alok}
          initialAllowanceDay={allowanceDay}
          initialKosCost={kosCost}
          initialInternetCost={internetCost}
          onComplete={handleOnboardingComplete}
          onSkip={handleSkipOnboarding}
        />
      )}

      {/* Navigasi Tab Mode Pelajar dengan Active Pill Animasi */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-1.5 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.05)] grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {[
          { id: 'ringkasan' as const, label: 'Ringkasan', Icon: GraduationCap },
          { id: 'radar' as const, label: 'Cost Radar & Makan', Icon: Radar },
          { id: 'keuangan' as const, label: 'Kas & Anggaran', Icon: Wallet },
          { id: 'semua' as const, label: 'Tampilkan Semua', Icon: LayoutGrid },
        ].map((tab) => {
          const TabIcon = tab.Icon;
          const isActive = activeSection === tab.id;
          return (
            <MotionButton
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`relative min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                isActive ? 'text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="pelajar-tab-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-sm shadow-indigo-500/20"
                  aria-hidden="true"
                />
              )}
              <TabIcon className="relative z-10 w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span className="relative z-10 truncate">{tab.label}</span>
            </MotionButton>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: SAKU_EASE }}
          className="space-y-5"
        >

      {(activeSection === 'ringkasan' || activeSection === 'semua') && (
        <PelajarStitchSuite
          hasData={hasFinancialData}
          currentBalance={currentBalance}
          incomeMonth={incomeMonth}
          expenseMonth={expenseMonth}
          spentToday={spentToday}
          allowanceDay={allowanceDay}
          unpaidFixedCosts={unpaidFixedCosts}
          dailyLimit={dailyLimit}
          radarSignals={radarSignals}
          cats={cats}
          incCats={incCats}
          tx={tx}
          targets={targets}
          todayKey={todayKey}
          onAddTransaction={addTransaction}
          onOpenRadarTab={() => setActiveSection('radar')}
          onOpenOnboarding={() => setForceOnboarding(true)}
          externalTxModalOpen={txModalOpen}
          onExternalTxModalClose={() => setTxModalOpen(false)}
        />
      )}

      {(activeSection === 'keuangan' || activeSection === 'semua') && (
        <CoreOverview
          category="pelajar"
          title="Dashboard Pelajar & Mahasiswa"
          subtitle="Atur uang saku, kelola kategori pengeluaran, dan pantau anggaran bulanan."
          heroGradient="bg-gradient-to-br from-[#6366F1] via-[#7C3AED] to-[#8B5CF6]"
          accentBg="bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]"
          cats={cats}
          incCats={incCats}
          tx={tx}
          targets={targets}
          todayKey={todayKey}
          alok={S.alok}
          addTransaction={addTransaction}
          deleteTransaction={deleteTransaction}
          addCategory={addCategory}
          deleteCategory={deleteCategory}
          setCategoryBudget={setCategoryBudget}
          updateAlok={updateAlok}
          sum={sum}
          isIn={isIn}
          hidePageHeader
        />
      )}

      {(activeSection === 'radar' || activeSection === 'semua') && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Kartu 1: Pengaturan Batas Harian & Kewajiban Tetap */}
            <MotionCard hoverLift={false} className="lg:col-span-5 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-indigo-600 font-bold">
                  <CalendarClock className="w-5 h-5" aria-hidden="true" />
                  <h2 className="text-sm sm:text-base text-slate-900 font-extrabold">
                    Pengaturan Batas Harian
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setForceOnboarding(true)}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Wizard 3 Langkah</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Uang Saku / Saldo Awal (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={S.alok}
                    onChange={(e) => updateAlok(Number(e.target.value) || 0)}
                    className="w-full min-h-[44px] min-w-0 mt-1 px-3 py-2 text-sm font-bold tabular-nums bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Tanggal Kiriman (1–28)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={allowanceDay}
                    onChange={(e) => updateAllowanceDay(Number(e.target.value))}
                    className="w-full min-h-[44px] min-w-0 mt-1 px-3 py-2 text-sm font-bold tabular-nums bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className={`rounded-xl border p-4 space-y-1.5 ${statusMeta.cls}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase">Jatah Aman Per Hari</p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/80">
                    <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>
                <p className="text-2xl font-extrabold tabular-nums">
                  {hasFinancialData ? formatRupiah(dailyLimit.batasHarian) : 'Belum ada data'}
                </p>
                {hasFinancialData ? (
                  <>
                    <p className="text-xs tabular-nums">
                      Dana fleksibel {formatRupiah(dailyLimit.danaFleksibel)} ÷{' '}
                      <strong>{dailyLimit.sisaHari} hari</strong>
                    </p>
                    <p className="text-xs pt-0.5">{dailyLimit.pesanStatus}</p>
                  </>
                ) : (
                  <p className="text-xs">
                    Masukkan uang saku atau catat pemasukan untuk melihat perhitungan jatah harian.
                  </p>
                )}
              </div>
            </MotionCard>

            {/* Kartu 2 (Terpisah): Peringatan Pengeluaran Boros (Cost Radar) */}
            <MotionCard hoverLift={false} className="lg:col-span-7 rounded-3xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Radar className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Cost Radar — Peringatan Pengeluaran
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cost Radar memantau otomatis lonjakan pengeluaran atau transaksi kecil berulang dalam 7 hari terakhir.
                  </p>
                </div>
              </div>

              {tx.length === 0 ? (
                <div className="bg-[#F8F9FC] border border-slate-200 rounded-2xl p-4 flex items-start gap-3">
                  <MinusCircle className="w-5 h-5 text-slate-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-slate-700 space-y-1">
                    <p className="font-bold text-slate-900">Belum ada data</p>
                    <p>
                      Catat pengeluaran pertama Anda agar Cost Radar bisa mendeteksi potensi pemborosan lebih awal.
                    </p>
                  </div>
                </div>
              ) : radarSignals.length === 0 ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-emerald-900 space-y-1">
                    <p className="font-bold">Belum Ada Kebocoran Terdeteksi</p>
                    <p>Pola belanja 7 hari terakhir masih sesuai tempo anggaran Anda.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {radarSignals.map((sig, i) => (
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

              <ContextualLiteracyCard context="cost_radar" mode="pelajar" />
            </MotionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Kartu 3 (Terpisah): Rekomendasi Tempat Makan & Resep Hemat */}
            <MotionCard hoverLift={false} className="lg:col-span-8 rounded-3xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Rekomendasi Tempat Makan &amp; Menu Hemat
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Temukan resep hemat, lokasi tempat makan terdekat (Mapbox), serta daftar menu yang cocok dengan sisa jatah harian Anda.
                  </p>
                </div>
              </div>

              <CostRadarFoodPanel dailyLimit={dailyLimit.batasHarian} spentToday={spentToday} />
            </MotionCard>

            {/* Kartu 4: Split Bill Teman */}
            <MotionCard
              hoverLift={false}
              id="pelajar-splitbill"
              className="lg:col-span-4 rounded-3xl p-5 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2 text-indigo-600 font-bold">
                <Users className="w-5 h-5" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">Split Bill Teman</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-gray-700">Nama Tagihan</label>
                  <input
                    type="text"
                    value={billTitle}
                    onChange={(e) => {
                      setBillTitle(e.target.value);
                      persistSplit(e.target.value, billTotal, members);
                    }}
                    className="w-full min-h-[44px] min-w-0 mt-1 px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-gray-700">Total (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={billTotal}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBillTotal(v);
                      persistSplit(billTitle, v, members);
                    }}
                    className="w-full min-h-[44px] min-w-0 mt-1 px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 via-violet-50/70 to-blue-50/60 border border-indigo-200/80 rounded-2xl p-3.5 text-center">
                <p className="text-xs text-indigo-700 font-semibold">{billTitle || 'Patungan'}</p>
                <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {billTotal > 0 ? `${formatRupiah(perPerson)} / orang` : 'Belum ada tagihan'}
                </p>
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs"
                  >
                    <span className={`font-semibold truncate ${m.paid ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                      {m.name} ({formatRupiah(perPerson)})
                    </span>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleMemberPaid(m.id)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg font-semibold ${
                          m.paid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-white border border-gray-300 text-gray-700'
                        }`}
                      >
                        {m.paid ? 'Lunas' : 'Belum'}
                      </button>
                      {members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMember(m.id)}
                          aria-label={`Hapus ${m.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-gray-500 hover:text-red-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={addMember} className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="Tambah nama teman..."
                  value={newMember}
                  onChange={(e) => setNewMember(e.target.value)}
                  className="flex-1 min-h-[44px] min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
                <MotionButton
                  type="submit"
                  aria-label="Tambah teman patungan"
                  className="min-h-[44px] min-w-[44px] px-3 py-2 bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                </MotionButton>
              </form>
              <ContextualLiteracyCard context="split_bill" mode="pelajar" />
            </MotionCard>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
