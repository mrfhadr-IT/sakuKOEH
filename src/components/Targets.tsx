'use client';

import React, { useMemo, useState } from 'react';
import { useDompetku } from '@/hooks/useDompetku';
import { formatRupiah } from '@/lib/finance/format';
import { getCategoryConfig } from '@/lib/constants/categories';
import { getJakartaDateParts } from '@/lib/finance/engine';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { MotionCard, MotionProgressBar } from '@/components/ui/MotionPrimitives';
import {
  analyzeGoalFeasibility,
  evaluateRiskProfile,
  recommendInstruments,
  simulateInvestmentScenarios,
  generateGoalGapSolutions,
  type GoalFlexibility,
  type GoalPriority,
  type RiskProfileAnswers,
} from '@/lib/finance/saving-advisor';
import {
  Target as TargetIcon,
  Plus,
  Trash2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  ExternalLink,
  RefreshCw,
  Sliders,
} from 'lucide-react';

export default function Targets() {
  const { category, targets, addTarget, updateTarget, addToTarget, deleteTarget } = useDompetku();
  const catConfig = getCategoryConfig(category);
  const jakarta = getJakartaDateParts();

  // Form tambah target
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [collected, setCollected] = useState('0');
  const [monthlySaving, setMonthlySaving] = useState('');
  const [months, setMonths] = useState('12');
  const [startDate, setStartDate] = useState(jakarta.dateKey);
  const [priority, setPriority] = useState<GoalPriority>('tinggi');
  const [flexibility, setFlexibility] = useState<GoalFlexibility>('fleksibel');
  const [depositInputs, setDepositInputs] = useState<Record<number, string>>({});

  // Smart Saving Advisor state
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [showSimulation, setShowSimulation] = useState(true);
  const [editingStrategy, setEditingStrategy] = useState(false);
  const [riskAnswers, setRiskAnswers] = useState<RiskProfileAnswers>({});
  const [chosenSolutionId, setChosenSolutionId] = useState<'A' | 'B' | 'C' | 'D' | 'E' | null>(null);
  const [chosenInstrumentId, setChosenInstrumentId] = useState<string>('');
  const [strategyNotice, setStrategyNotice] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!name.trim() || amt <= 0) return;
    const m = Math.max(1, Number(months) || 12);
    const ms = Math.max(0, Number(monthlySaving) || 0);
    const col = Math.max(0, Number(collected) || 0);

    addTarget(name.trim(), amt, undefined, {
      v: col,
      monthlySaving: ms,
      months: m,
      startDate,
      priority,
      flexibility,
    });
    setName('');
    setAmount('');
    setCollected('0');
    setMonthlySaving('');
    setMonths('12');
    setSelectedIdx(targets.length);
  };

  const handleLoadExample = () => {
    setName('Membeli Motor');
    setAmount('15000000');
    setCollected('0');
    setMonthlySaving('200000');
    setMonths('36');
    setStartDate(jakarta.dateKey);
    setPriority('tinggi');
    setFlexibility('fleksibel');
  };

  const handleDeposit = (idx: number) => {
    const amt = Number(depositInputs[idx] || 0);
    if (amt > 0) {
      addToTarget(idx, amt);
      setDepositInputs((prev) => ({ ...prev, [idx]: '' }));
    }
  };

  const selectedTarget = selectedIdx !== null ? targets[selectedIdx] : null;
  const activeMonths = Math.max(1, selectedTarget?.months ?? 12);
  const activeMonthly = Math.max(0, selectedTarget?.monthlySaving ?? 0);

  const riskEval = useMemo(() => evaluateRiskProfile(riskAnswers), [riskAnswers]);

  const feasibility = useMemo(() => {
    if (!selectedTarget) return null;
    return analyzeGoalFeasibility({
      name: selectedTarget.n,
      targetAmount: selectedTarget.t,
      collectedAmount: selectedTarget.v,
      monthlySaving: activeMonthly,
      months: activeMonths,
      startDate: selectedTarget.startDate ?? jakarta.dateKey,
      priority: selectedTarget.priority ?? 'sedang',
      flexibility: selectedTarget.flexibility ?? 'fleksibel',
      riskProfile: riskEval.profile ?? selectedTarget.riskProfile,
      needsFastLiquidity: riskAnswers.fastLiquidity === 'ya',
    });
  }, [selectedTarget, activeMonthly, activeMonths, jakarta.dateKey, riskEval.profile, riskAnswers.fastLiquidity]);

  const recommendations = useMemo(() => {
    if (!selectedTarget || !riskEval.isComplete || !riskEval.profile) return [];
    return recommendInstruments(activeMonths, riskEval.profile, {
      needsFastLiquidity: riskAnswers.fastLiquidity === 'ya',
      monthlySaving: activeMonthly,
      collectedAmount: selectedTarget.v,
    });
  }, [selectedTarget, riskEval, activeMonths, riskAnswers.fastLiquidity, activeMonthly]);

  const simulations = useMemo(() => {
    if (!selectedTarget) return [];
    return simulateInvestmentScenarios(selectedTarget.t, selectedTarget.v, activeMonthly, activeMonths);
  }, [selectedTarget, activeMonthly, activeMonths]);

  const gapSolutions = useMemo(() => {
    if (!selectedTarget || simulations.length === 0) return [];
    return generateGoalGapSolutions(selectedTarget.t, selectedTarget.v, activeMonthly, activeMonths, simulations);
  }, [selectedTarget, activeMonthly, activeMonths, simulations]);

  const handleApplyStrategy = () => {
    if (selectedIdx === null || !selectedTarget) return;
    const sol = gapSolutions.find((s) => s.id === chosenSolutionId);
    const updates: Partial<typeof selectedTarget> = {
      strategyApplied: true,
      riskProfile: riskEval.profile ?? selectedTarget.riskProfile,
      selectedInstrument: chosenInstrumentId || recommendations[0]?.instrument.id,
    };
    if (sol?.newMonthlySaving !== undefined) updates.monthlySaving = sol.newMonthlySaving;
    if (sol?.newMonths !== undefined) updates.months = sol.newMonths;
    if (sol?.newTargetAmount !== undefined) updates.t = sol.newTargetAmount;

    updateTarget(selectedIdx, updates);
    setEditingStrategy(false);
    setStrategyNotice('Strategi berhasil diterapkan ke target menabung Anda!');
    setTimeout(() => setStrategyNotice(null), 4000);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <MotionCard hoverLift={false} className="rounded-3xl p-5">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          Target Menabung Mode {catConfig.label}
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2 mt-1">
          <TargetIcon className="w-6 h-6 text-indigo-600" />
          Target Menabung &amp; Smart Saving Advisor
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Kelola target tabungan Anda sekaligus analisis kelayakan, profil risiko, simulasi skenario, dan solusi kesenjangan dana.
        </p>
      </MotionCard>

      <ContextualLiteracyCard context="target" mode={category} />

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Daftar Target & Form Tambah */}
        <div className="lg:col-span-5 space-y-5">
          {/* Daftar Target */}
          <div className="space-y-3">
            {targets.length === 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-500">
                Belum ada target menabung. Tambahkan target baru di bawah ini atau muat contoh kasus.
              </div>
            )}
            {targets.map((t, i) => {
              const progress = t.t > 0 ? Math.min(100, Math.round((t.v / t.t) * 100)) : 0;
              const isSelected = selectedIdx === i;
              return (
                <div
                  key={i}
                  className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3 transition-all ${
                    isSelected ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-gray-900">{t.n}</h3>
                        {t.strategyApplied && (
                          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                            Strategi Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {formatRupiah(t.v)} dari {formatRupiah(t.t)}
                        {t.months ? ` • ${t.months} bln` : ''}
                        {t.monthlySaving ? ` • ${formatRupiah(t.monthlySaving)}/bln` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deleteTarget(i);
                        if (selectedIdx === i) setSelectedIdx(null);
                      }}
                      aria-label="Hapus target"
                      className="text-gray-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <MotionProgressBar percent={progress} className="flex-1 h-2 bg-slate-100" />
                    <span className="text-xs font-bold text-gray-700">{progress}%</span>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      type="number"
                      min="1"
                      data-gi={i}
                      placeholder="Setor (Rp)"
                      value={depositInputs[i] ?? ''}
                      onChange={(e) => setDepositInputs((prev) => ({ ...prev, [i]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleDeposit(i);
                        }
                      }}
                      className="w-28 px-2.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeposit(i)}
                      className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-lg"
                    >
                      Setor
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIdx(i);
                        setEditingStrategy(false);
                      }}
                      className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded-lg"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Analisis Target Saya
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Form Tambah Target Baru */}
          <form onSubmit={handleAdd} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-600" />
                Buat Target Menabung Baru
              </h2>
              <button
                type="button"
                onClick={handleLoadExample}
                className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg"
              >
                Contoh: Beli Motor 15Jt
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-gray-600 mb-1">Nama Tujuan</label>
                <input
                  type="text"
                  placeholder="Contoh: Membeli Motor / Dana Pendidikan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Target Nominal (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="15000000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Dana Terkumpul (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={collected}
                    onChange={(e) => setCollected(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Setoran Rutin / Bln (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="200000"
                    value={monthlySaving}
                    onChange={(e) => setMonthlySaving(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Target Waktu (Bulan)</label>
                  <input
                    type="number"
                    min="1"
                    value={months}
                    onChange={(e) => setMonths(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Mulai</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-2 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Prioritas</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as GoalPriority)}
                    className="w-full px-2 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="tinggi">Tinggi</option>
                    <option value="sedang">Sedang</option>
                    <option value="rendah">Rendah</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Fleksibilitas</label>
                  <select
                    value={flexibility}
                    onChange={(e) => setFlexibility(e.target.value as GoalFlexibility)}
                    className="w-full px-2 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="fleksibel">Fleksibel</option>
                    <option value="ketat">Ketat</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl"
            >
              Simpan & Analisis Target
            </button>
          </form>
        </div>

        {/* Kolom Kanan: Smart Saving Advisor (A–E) */}
        <div className="lg:col-span-7">
          {!selectedTarget || !feasibility ? (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-emerald-500 mx-auto" />
              <h2 className="text-lg font-bold text-gray-900">Smart Saving Advisor Siap Membantu</h2>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                Pilih salah satu target di sebelah kiri dan klik <strong>Analisis Target Saya</strong> untuk melihat analisis kelayakan, profil risiko, rekomendasi instrumen resmi, simulasi 3 skenario, dan solusi kesenjangan dana.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-6">
              {strategyNotice && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {strategyNotice}
                </div>
              )}

              {/* A. Goal Overview */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                    A. Ringkasan Tujuan
                  </span>
                  <h2 className="text-xl font-extrabold text-gray-900">{selectedTarget.n}</h2>
                  <p className="text-xs text-gray-500">
                    Target {formatRupiah(selectedTarget.t)} • Terkumpul {formatRupiah(selectedTarget.v)} ({feasibility.persentaseProgres}%) • Waktu {activeMonths} bulan
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSimulation((v) => !v)}
                    className="px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                  >
                    {showSimulation ? 'Sembunyikan Simulasi' : 'Lihat Simulasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingStrategy((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                  >
                    <Sliders className="w-3.5 h-3.5" /> Ubah Strategi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRiskAnswers({});
                      setChosenSolutionId(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Evaluasi Ulang
                  </button>
                </div>
              </div>

              {/* Ubah Parameter Target Langsung */}
              {editingStrategy && selectedIdx !== null && (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 grid sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Setoran Bulanan (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={activeMonthly}
                      onChange={(e) => updateTarget(selectedIdx, { monthlySaving: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Jangka Waktu (Bulan)</label>
                    <input
                      type="number"
                      min="1"
                      value={activeMonths}
                      onChange={(e) => updateTarget(selectedIdx, { months: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Target Nominal (Rp)</label>
                    <input
                      type="number"
                      min="1"
                      value={selectedTarget.t}
                      onChange={(e) => updateTarget(selectedIdx, { t: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* B. Financial Gap Analysis */}
              <div className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                  B. Analisis Kesenjangan Dana (Feasibility)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                    <p className="text-[11px] text-gray-500">Total Setoran ({activeMonths} bln)</p>
                    <p className="text-sm font-extrabold text-gray-900">{formatRupiah(feasibility.totalSetoran)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                    <p className="text-[11px] text-gray-500">Kesenjangan Dana</p>
                    <p className={`text-sm font-extrabold ${feasibility.kesenjanganDana > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      {formatRupiah(feasibility.kesenjanganDana)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                    <p className="text-[11px] text-gray-500">Setoran Saat Ini</p>
                    <p className="text-sm font-extrabold text-gray-900">{formatRupiah(activeMonthly)}/bln</p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                    <p className="text-[11px] text-gray-500">Kebutuhan Tanpa Investasi</p>
                    <p className="text-sm font-extrabold text-indigo-700">
                      {formatRupiah(feasibility.kebutuhanSetoranTanpaInvestasi)}/bln
                    </p>
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    feasibility.status === 'realistis'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : feasibility.status === 'perlu-penyesuaian'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1.5">
                    {feasibility.status === 'realistis' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    Status: {feasibility.statusLabel}
                  </p>
                  <p>{feasibility.penjelasanPenyebab}</p>
                </div>
              </div>

              {/* C. Personalized Risk Profiling & Investment Recommendation */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                    C. Profil Risiko & Rekomendasi Instrumen
                  </span>
                  <span className="text-xs font-bold text-gray-700">
                    Profil: {riskEval.profileLabel} ({riskEval.answeredCount}/{riskEval.totalQuestions})
                  </span>
                </div>

                {/* 6 Pertanyaan Profil Risiko */}
                <div className="grid sm:grid-cols-2 gap-2.5 bg-gray-50 p-3.5 rounded-xl border border-gray-200 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">1. Respons jika nilai investasi turun?</label>
                    <select
                      value={riskAnswers.dropResponse ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, dropResponse: e.target.value as RiskProfileAnswers['dropResponse'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="jual-semua">Jual semua agar tidak rugi lebih dalam</option>
                      <option value="tahan-tunggu">Tahan dan tunggu pulih</option>
                      <option value="tambah-beli">Tambah beli di harga lebih rendah</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">2. Tanggal kebutuhan dana pasti?</label>
                    <select
                      value={riskAnswers.fixedDate ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, fixedDate: e.target.value as RiskProfileAnswers['fixedDate'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="pasti">Ya, tanggal sudah pasti</option>
                      <option value="fleksibel">Fleksibel, bisa bergeser</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">3. Kepemilikan dana darurat?</label>
                    <select
                      value={riskAnswers.hasEmergencyFund ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, hasEmergencyFund: e.target.value as RiskProfileAnswers['hasEmergencyFund'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="belum">Belum punya dana darurat</option>
                      <option value="sebagian">Baru terkumpul sebagian</option>
                      <option value="sudah">Sudah cukup (≥ 3–6x pengeluaran)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">4. Butuh pencairan cepat?</label>
                    <select
                      value={riskAnswers.fastLiquidity ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, fastLiquidity: e.target.value as RiskProfileAnswers['fastLiquidity'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="ya">Ya, harus mudah dicairkan kapan saja</option>
                      <option value="tidak">Tidak, sesuai jadwal target</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">5. Toleransi penurunan nilai?</label>
                    <select
                      value={riskAnswers.maxLossTolerance ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, maxLossTolerance: e.target.value as RiskProfileAnswers['maxLossTolerance'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="0-5">Maksimal 0% – 5%</option>
                      <option value="5-15">Sekitar 5% – 15%</option>
                      <option value="15-plus">Lebih dari 15% untuk jangka panjang</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">6. Prioritas utama?</label>
                    <select
                      value={riskAnswers.priorityGoal ?? ''}
                      onChange={(e) => setRiskAnswers((p) => ({ ...p, priorityGoal: e.target.value as RiskProfileAnswers['priorityGoal'] }))}
                      className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-lg"
                    >
                      <option value="">-- Pilih jawaban --</option>
                      <option value="keamanan">Keamanan pokok dana</option>
                      <option value="seimbang">Seimbang aman & bertumbuh</option>
                      <option value="pertumbuhan">Pertumbuhan maksimal</option>
                    </select>
                  </div>
                </div>

                {!riskEval.isComplete ? (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <ShieldCheck className="w-4 h-4 inline mr-1.5 text-amber-600" />
                    {riskEval.explanation}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900">
                      <strong>Hasil Profil Risiko ({riskEval.profileLabel}):</strong> {riskEval.explanation}
                    </div>
                    <div className="grid gap-2.5">
                      {recommendations.map((rec) => {
                        const isPicked = chosenInstrumentId === rec.instrument.id;
                        return (
                          <div
                            key={rec.instrument.id}
                            onClick={() => setChosenInstrumentId(rec.instrument.id)}
                            className={`cursor-pointer rounded-xl border p-3.5 text-xs space-y-1.5 transition-all ${
                              isPicked ? 'border-emerald-500 bg-emerald-50/50' : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-sm text-gray-900">{rec.instrument.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
                                {rec.fitLabel} • Risiko {rec.instrument.riskLevel}
                              </span>
                            </div>
                            <p className="text-gray-700">{rec.reasonForGoal}</p>
                            <p className="text-gray-500">
                              <strong>Karakteristik:</strong> {rec.instrument.characteristics}
                            </p>
                            <p className="text-gray-500">
                              <strong>Likuiditas & Biaya:</strong> {rec.instrument.liquidity}. {rec.instrument.feeInfo}.
                            </p>
                            <p className="text-gray-500">
                              <strong>Min. Pembelian:</strong> {rec.instrument.minPurchaseInfo}
                            </p>
                            <div className="flex items-center justify-between pt-1 text-[11px] text-gray-400">
                              <span>{rec.instrument.dataUpdatedNote}</span>
                              <a
                                href={rec.instrument.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline flex-shrink-0"
                              >
                                {rec.instrument.sourceName} <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* D. Investment Simulation (3 Skenario) */}
              {showSimulation && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                      D. Simulasi Pertumbuhan Investasi (3 Skenario)
                    </span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <strong>Catatan Penting:</strong> Angka di bawah adalah <strong>asumsi simulasi matematis</strong> (Future Value setoran akhir bulan setelah estimasi biaya pengelolaan), <strong>bukan data historis aktual</strong> dan <strong>bukan jaminan keuntungan</strong>.
                  </p>

                  <div className="grid sm:grid-cols-3 gap-3">
                    {simulations.map((sim) => {
                      const pctOfTarget = selectedTarget.t > 0 ? Math.min(100, Math.round((sim.estimasiNilaiAkhir / selectedTarget.t) * 100)) : 100;
                      return (
                        <div key={sim.id} className="rounded-xl border border-gray-200 p-3.5 space-y-2 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-gray-900">{sim.label}</span>
                            <span className="text-[11px] font-semibold text-indigo-700">
                              Asumsi {sim.netAnnualReturnPct}%/thn
                            </span>
                          </div>
                          <div className="space-y-1 text-gray-600">
                            <div className="flex justify-between">
                              <span>Modal Disetor</span>
                              <span className="font-semibold text-gray-900">{formatRupiah(sim.totalModalDisetor)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Estimasi Nilai Akhir</span>
                              <span className="font-bold text-emerald-700">{formatRupiah(sim.estimasiNilaiAkhir)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Estimasi Hasil</span>
                              <span className="font-semibold text-gray-800">+{formatRupiah(sim.estimasiKeuntungan)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Kesenjangan Target</span>
                              <span className={`font-bold ${sim.kesenjanganTerhadapTarget > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                                {formatRupiah(sim.kesenjanganTerhadapTarget)}
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pctOfTarget}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* E. Goal Gap Solutions & Action Plan */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                  E. Solusi Kesenjangan Dana & Rencana Aksi
                </span>
                <div className="grid gap-2">
                  {gapSolutions.map((sol) => {
                    const isPicked = chosenSolutionId === sol.id;
                    return (
                      <button
                        key={sol.id}
                        type="button"
                        onClick={() => setChosenSolutionId(sol.id)}
                        className={`text-left rounded-xl border p-3 text-xs transition-all ${
                          isPicked
                            ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-200'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <p className="font-bold text-gray-900">{sol.title}</p>
                        <p className="text-gray-500 mt-0.5">{sol.description}</p>
                        <p className="text-emerald-700 font-semibold mt-1">{sol.detailMetric}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-[11px] text-gray-500">
                    Jadwal evaluasi disarankan setiap bulan. Perubahan hanya diterapkan setelah Anda menyetujui.
                  </p>
                  <button
                    type="button"
                    onClick={handleApplyStrategy}
                    disabled={!chosenSolutionId && !chosenInstrumentId}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl disabled:opacity-50"
                  >
                    Terapkan Strategi
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
