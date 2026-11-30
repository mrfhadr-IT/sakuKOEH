'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { AppCategory } from '@/types/database';
import type { Category, Target, Transaction } from '@/hooks/useDompetku';
import {
  computeFinancialSnapshot,
  getUnpaidObligationsFromStorage,
} from '@/lib/finance/engine';
import {
  generateSmartBudgetRecommendation,
  type BudgetPriority,
  type RecommendedAllocationItem,
} from '@/lib/finance/smart-budget';
import { analyzeCategoryBudgets } from '@/lib/finance/smart-category';
import { analyzeCostRadar, type TransactionForRadar } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import {
  Sparkles,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  ArrowRight,
  Wand2,
} from 'lucide-react';

interface SmartFinancePanelProps {
  category: AppCategory;
  alok: number;
  cats: Category[];
  tx: Transaction[];
  targets: Target[];
  onApplyBudgetRecommendation: (catId: string, amount: number) => void;
  onUpdateAlok?: (alok: number) => void;
}

export default function SmartFinancePanel({
  category,
  alok,
  cats,
  tx,
  targets,
  onApplyBudgetRecommendation,
  onUpdateAlok,
}: SmartFinancePanelProps) {
  const unpaidObligations = useMemo(() => getUnpaidObligationsFromStorage(category), [category]);

  const nextIncomeDay = useMemo(() => {
    if (typeof window === 'undefined' || category !== 'pelajar') return undefined;
    try {
      const saved = localStorage.getItem('sakukita.pelajar.allowance_day');
      return saved ? Number(saved) : undefined;
    } catch {
      return undefined;
    }
  }, [category]);

  const plannedMonthlySaving = useMemo(() => {
    return targets.reduce((s, t) => s + Math.max(0, Math.round((t.t - t.v) / 6)), 0);
  }, [targets]);

  const snapshot = useMemo(
    () =>
      computeFinancialSnapshot({
        saldoAwal: alok,
        tx,
        cats,
        targets,
        kewajibanBelumDibayar: unpaidObligations,
        alokasiTabunganManual: plannedMonthlySaving,
        nextIncomeDay,
      }),
    [alok, tx, cats, targets, unpaidObligations, plannedMonthlySaving, nextIncomeDay]
  );

  // Analisis kategori & insight
  const categoryAnalysis = useMemo(
    () =>
      analyzeCategoryBudgets(
        cats,
        tx,
        snapshot.monthKey,
        snapshot.hariBerjalan,
        snapshot.totalHariPeriode
      ),
    [cats, tx, snapshot.monthKey, snapshot.hariBerjalan, snapshot.totalHariPeriode]
  );

  const radarInsights = useMemo(() => {
    const [yStr, mStr] = snapshot.monthKey.split('-');
    const prevDate = new Date(Number(yStr), Number(mStr) - 2, 1);
    const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const toRadar = (arr: Transaction[]): TransactionForRadar[] =>
      arr
        .filter((t) => t.type !== 'in')
        .map((t) => ({
          id: t.id,
          categoryId: t.c,
          categoryName: cats.find((c) => c.id === t.c)?.n ?? t.c,
          amount: t.a,
          transactionDate: t.d,
        }));

    const thisMonthTx = toRadar(tx.filter((t) => t.d.startsWith(snapshot.monthKey)));
    const lastMonthTx = toRadar(tx.filter((t) => t.d.startsWith(prevMonthKey)));

    return analyzeCostRadar(thisMonthTx, lastMonthTx, {
      categories: cats.map((c) => ({ id: c.id, name: c.n, budget: c.b })),
      periodProgress: snapshot.hariBerjalan / Math.max(1, snapshot.totalHariPeriode),
      totalBudget: snapshot.totalAnggaran,
    });
  }, [tx, cats, snapshot.monthKey, snapshot.hariBerjalan, snapshot.totalHariPeriode, snapshot.totalAnggaran]);

  // ── Smart Budget Recommendation (Phase 2) ──
  const [showPlanner, setShowPlanner] = useState(false);
  const [recFunds, setRecFunds] = useState(String(Math.max(snapshot.saldoAktual, 1500000)));
  const [recFixed, setRecFixed] = useState(String(unpaidObligations));
  const [recSaving, setRecSaving] = useState(String(plannedMonthlySaving || 200000));
  const [recPriority, setRecPriority] = useState<BudgetPriority>(
    category === 'umkm' ? 'usaha' : 'seimbang'
  );
  const [recPeriodDays, setRecPeriodDays] = useState('30');
  const [manualMode, setManualMode] = useState(false);
  const [draftItems, setDraftItems] = useState<RecommendedAllocationItem[] | null>(null);
  const [summaryNote, setSummaryNote] = useState('');
  const [appliedNotice, setAppliedNotice] = useState(false);

  const handleGenerateRecommendation = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const res = generateSmartBudgetRecommendation({
      category,
      availableFunds: Number(recFunds) || 0,
      fixedExpenses: Number(recFixed) || 0,
      savingsTarget: Number(recSaving) || 0,
      priority: recPriority,
      periodDays: Math.max(1, Number(recPeriodDays) || 30),
      cats,
      tx,
    });
    setDraftItems(res.items);
    setSummaryNote(res.summaryNote);
    setManualMode(false);
    setAppliedNotice(false);
  };

  const handleManualItemChange = (id: string, val: number) => {
    if (!draftItems) return;
    setDraftItems(
      draftItems.map((item) => (item.id === id ? { ...item, amount: Math.max(0, val) } : item))
    );
  };

  const draftTotal = (draftItems ?? []).reduce((s, i) => s + i.amount, 0);
  const targetFunds = Math.max(0, Number(recFunds) || 0);
  const draftDiff = targetFunds - draftTotal;

  const handleApplyRecommendation = () => {
    if (!draftItems || draftDiff < 0) return;
    for (const item of draftItems) {
      if (item.catId) {
        onApplyBudgetRecommendation(item.catId, item.amount);
      }
    }
    if (onUpdateAlok && targetFunds > 0 && alok === 0) {
      onUpdateAlok(targetFunds);
    }
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 3500);
  };

  const attentionCats = categoryAnalysis.analyses.filter(
    (a) => a.burnRateStatus === 'terlalu-cepat' || (a.budget > 0 && a.pct >= 75)
  );

  const statusBadge = {
    aman: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    waspada: 'bg-amber-100 text-amber-800 border-amber-200',
    kritis: 'bg-red-100 text-red-800 border-red-200',
  }[snapshot.statusKondisi];

  const statusLabel = {
    aman: 'Aman',
    waspada: 'Waspada',
    kritis: 'Kritis',
  }[snapshot.statusKondisi];

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-5">
      {/* Header Smart Financial Insight */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-gray-900">Smart Financial Insight</h2>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${statusBadge}`}>
              Kondisi: {statusLabel}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Perhitungan adaptif zona waktu Asia/Jakarta ({snapshot.dateKey}) • Sisa {snapshot.sisaHari} hari periode ini
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowPlanner((v) => !v);
            if (!draftItems) {
              setRecFunds(String(Math.max(snapshot.saldoAktual, 1500000)));
              setRecFixed(String(unpaidObligations));
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-900 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          <Wand2 className="w-4 h-4 text-emerald-300" />
          {showPlanner ? 'Tutup Rekomendasi Budget' : 'Buat Rekomendasi Budget'}
        </button>
      </div>

      {/* Ringkasan Metrik Engine (Phase 7 & 8) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[11px] font-semibold text-gray-500">Batas Harian Adaptif</p>
          <p className="text-lg font-extrabold text-gray-900 mt-0.5">{formatRupiah(snapshot.batasHarian)}</p>
          <p className="text-[11px] text-gray-500">Hari ini: {formatRupiah(snapshot.pengeluaranHariIni)}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[11px] font-semibold text-gray-500">Dana Fleksibel</p>
          <p className="text-lg font-extrabold text-emerald-700 mt-0.5">{formatRupiah(snapshot.danaFleksibel)}</p>
          <p className="text-[11px] text-gray-500">
            Kewajiban: {formatRupiah(snapshot.kewajibanBelumDibayar)}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[11px] font-semibold text-gray-500">Prediksi Sisa Akhir Periode</p>
          <p
            className={`text-lg font-extrabold mt-0.5 ${
              snapshot.prediksiSisaAkhirPeriode >= 0 ? 'text-gray-900' : 'text-red-600'
            }`}
          >
            {formatRupiah(snapshot.prediksiSisaAkhirPeriode)}
          </p>
          <p className="text-[11px] text-gray-500">Rata-rata {formatRupiah(snapshot.rataRataHarian)}/hari</p>
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
          <p className="text-[11px] font-semibold text-gray-500">Dana Belum Dialokasikan</p>
          <p
            className={`text-lg font-extrabold mt-0.5 ${
              snapshot.danaBelumDialokasikan >= 0 ? 'text-indigo-700' : 'text-amber-700'
            }`}
          >
            {formatRupiah(snapshot.danaBelumDialokasikan)}
          </p>
          <p className="text-[11px] text-gray-500">Total Budget: {formatRupiah(snapshot.totalAnggaran)}</p>
        </div>
      </div>

      {/* Panel Smart Budget Recommendation (Phase 2) */}
      {showPlanner && (
        <div className="border border-emerald-200 bg-emerald-50/40 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Generator Rekomendasi Anggaran Cerdas ({category.toUpperCase()})
            </h3>
          </div>

          <form onSubmit={handleGenerateRecommendation} className="grid sm:grid-cols-5 gap-2.5 text-xs">
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Dana Tersedia (Rp)</label>
              <input
                type="number"
                min="0"
                value={recFunds}
                onChange={(e) => setRecFunds(e.target.value)}
                className="w-full px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Pengeluaran Tetap (Rp)</label>
              <input
                type="number"
                min="0"
                value={recFixed}
                onChange={(e) => setRecFixed(e.target.value)}
                className="w-full px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Target Tabungan (Rp)</label>
              <input
                type="number"
                min="0"
                value={recSaving}
                onChange={(e) => setRecSaving(e.target.value)}
                className="w-full px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Prioritas</label>
              <select
                value={recPriority}
                onChange={(e) => setRecPriority(e.target.value as BudgetPriority)}
                className="w-full px-2.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              >
                <option value="seimbang">Seimbang</option>
                <option value="hemat">Fokus Hemat</option>
                <option value="tabungan">Kejar Tabungan</option>
                <option value="usaha">Fokus Operasional Usaha</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
              >
                Buat Rekomendasi Budget
              </button>
            </div>
          </form>

          {draftItems && (
            <div className="space-y-3 bg-white rounded-xl border border-emerald-200 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <p className="text-xs text-gray-600">{summaryNote}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setManualMode((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    {manualMode ? 'Selesai Ubah' : 'Sesuaikan Manual'}
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyRecommendation}
                    disabled={draftDiff < 0}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Terapkan Rekomendasi
                  </button>
                </div>
              </div>

              {appliedNotice && (
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  Rekomendasi anggaran berhasil diterapkan ke kategori aktif Anda!
                </div>
              )}

              <div className="divide-y divide-gray-100">
                {draftItems.map((item) => (
                  <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900">
                        {item.icon} {item.name}
                      </p>
                      <p className="text-xs text-gray-500">{item.reason}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {manualMode ? (
                        <input
                          type="number"
                          min="0"
                          step="10000"
                          value={item.amount}
                          onChange={(e) => handleManualItemChange(item.id, Number(e.target.value))}
                          className="w-32 px-2.5 py-1 text-xs font-bold bg-white text-gray-900 border border-gray-300 rounded-lg"
                        />
                      ) : (
                        <span className="text-sm font-extrabold text-emerald-700">
                          {formatRupiah(item.amount)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 flex justify-between text-xs font-bold">
                <span>Total Dialokasikan: {formatRupiah(draftTotal)}</span>
                <span className={draftDiff < 0 ? 'text-red-600' : 'text-gray-600'}>
                  {draftDiff === 0
                    ? 'Pas 100% sesuai dana'
                    : draftDiff > 0
                      ? `Sisa belum dialokasikan: ${formatRupiah(draftDiff)}`
                      : `Melebihi dana sebesar ${formatRupiah(Math.abs(draftDiff))}!`}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kategori Perlu Perhatian & Insight Penghematan */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Kategori Perlu Diperhatikan
            </h3>
            <Link href="/budget" className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-0.5">
              Kelola Budget <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {attentionCats.length === 0 ? (
            <p className="text-xs text-gray-500">
              Semua kategori anggaran masih berada dalam jalur aman.
            </p>
          ) : (
            <div className="space-y-1.5">
              {attentionCats.slice(0, 3).map((a) => (
                <div key={a.id} className="text-xs bg-white p-2.5 rounded-lg border border-amber-200 flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">
                    {a.icon} {a.name} ({a.pct}%)
                  </span>
                  <span className="text-amber-700 font-medium">Sisa {formatRupiah(a.remaining)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
            Rekomendasi Penghematan & Insight
          </h3>
          {radarInsights.length === 0 ? (
            <p className="text-xs text-gray-500">
              Catat beberapa transaksi untuk melihat deteksi pola pengeluaran dan saran penghematan otomatis.
            </p>
          ) : (
            <div className="space-y-2">
              {radarInsights.slice(0, 2).map((sig, i) => (
                <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-gray-200 space-y-1">
                  <p className="font-bold text-gray-900 flex items-center gap-1.5">
                    <AlertTriangle className={`w-3.5 h-3.5 flex-shrink-0 ${sig.severity === 'danger' ? 'text-red-500' : sig.severity === 'warning' ? 'text-amber-500' : 'text-emerald-600'}`} />
                    {sig.kondisi}
                  </p>
                  <p className="text-gray-500">{sig.dataDasar}</p>
                  <p className="text-emerald-700 font-medium">Saran: {sig.saranTindakan}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
