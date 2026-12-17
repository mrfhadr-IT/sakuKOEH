'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Calendar, Check, Home, Wallet, X } from 'lucide-react';
import { formatRupiah } from '@/lib/finance/format';
import { MotionButton, MotionProgressBar, SAKU_EASE } from '@/components/ui/MotionPrimitives';

interface PelajarOnboardingWizardProps {
  initialAllowance: number;
  initialAllowanceDay: number;
  initialKosCost: number;
  initialInternetCost: number;
  onComplete: (data: {
    allowance: number;
    allowanceDay: number;
    kosCost: number;
    internetCost: number;
  }) => void;
  onSkip: () => void;
}

export default function PelajarOnboardingWizard({
  initialAllowance,
  initialAllowanceDay,
  initialKosCost,
  initialInternetCost,
  onComplete,
  onSkip,
}: PelajarOnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [allowance, setAllowance] = useState(
    initialAllowance > 0 ? String(initialAllowance) : ''
  );
  const [allowanceDay, setAllowanceDay] = useState(
    initialAllowanceDay > 0 ? String(initialAllowanceDay) : '1'
  );
  const [kosCost, setKosCost] = useState(initialKosCost > 0 ? String(initialKosCost) : '');
  const [internetCost, setInternetCost] = useState(
    initialInternetCost > 0 ? String(initialInternetCost) : ''
  );

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete({
      allowance: Math.max(0, Number(allowance) || 0),
      allowanceDay: Math.min(28, Math.max(1, Number(allowanceDay) || 1)),
      kosCost: Math.max(0, Number(kosCost) || 0),
      internetCost: Math.max(0, Number(internetCost) || 0),
    });
  };

  const totalFixed = (Number(kosCost) || 0) + (Number(internetCost) || 0);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: SAKU_EASE }}
      aria-label="Pengaturan awal keuangan pelajar"
      className="bg-white rounded-3xl border border-indigo-200/80 shadow-[0_10px_32px_-10px_rgba(99,102,241,0.16)] p-5 sm:p-6 space-y-5"
    >
      {/* Header & Progress */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-3 py-1 rounded-full">
            <span>Langkah {step} dari 3</span>
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Atur Uang Saku Bulanan Anda
          </h2>
          <p className="text-xs text-slate-600">
            Isi 3 data singkat agar batas belanja harian otomatis akurat. Bisa dilewati kapan saja.
          </p>
        </div>
        <MotionButton
          type="button"
          onClick={onSkip}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Lewati</span>
        </MotionButton>
      </div>

      <MotionProgressBar percent={(step / 3) * 100} className="h-1.5" />

      {/* Stepper Indicator */}
      <div className="grid grid-cols-3 gap-2" aria-hidden="true">
        {[
          { num: 1, label: 'Uang Saku' },
          { num: 2, label: 'Tgl Kiriman' },
          { num: 3, label: 'Biaya Tetap' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-xl px-3 py-2 text-xs font-bold border flex items-center gap-2 transition-colors ${
              step === item.num
                ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                : step > item.num
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white/90 text-slate-900 inline-flex items-center justify-center text-[11px] font-extrabold flex-shrink-0">
              {step > item.num ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : item.num}
            </span>
            <span className="truncate">{item.label}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleFinish} className="space-y-4">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.22, ease: SAKU_EASE }}
        >
          {step === 1 && (
            <div className="space-y-3">
              <label htmlFor="onb-allowance" className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Wallet className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <span>Berapa uang saku bulanan Anda saat ini?</span>
              </label>
              <input
                id="onb-allowance"
                type="number"
                min="0"
                step="10000"
                placeholder="Contoh: 1500000"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white text-slate-900 border border-slate-200 rounded-xl text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex flex-wrap gap-2">
                {[1_000_000, 1_500_000, 2_000_000, 2_500_000].map((preset) => (
                  <MotionButton
                    key={preset}
                    type="button"
                    onClick={() => setAllowance(String(preset))}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                      Number(allowance) === preset
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {formatRupiah(preset)}
                  </MotionButton>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <label htmlFor="onb-day" className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Calendar className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <span>Tanggal berapa kiriman uang saku biasanya masuk? (1–28)</span>
              </label>
              <input
                id="onb-day"
                type="number"
                min="1"
                max="28"
                value={allowanceDay}
                onChange={(e) => setAllowanceDay(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white text-slate-900 border border-slate-200 rounded-xl text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex flex-wrap gap-2">
                {[1, 5, 10, 15, 25].map((d) => (
                  <MotionButton
                    key={d}
                    type="button"
                    onClick={() => setAllowanceDay(String(d))}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                      Number(allowanceDay) === d
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    Tanggal {d}
                  </MotionButton>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Home className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <span>Biaya tetap bulanan (Kos &amp; Internet)</span>
              </div>
              <p className="text-xs text-slate-600">
                Nominal ini akan otomatis disisihkan dari jatah belanja harian dan disimpan sebagai anggaran kategori Kos. Kosongkan jika sudah dibayar terpisah.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="onb-kos" className="block text-xs font-semibold text-slate-700 mb-1">
                    Biaya Sewa Kos / Bulan (Rp)
                  </label>
                  <input
                    id="onb-kos"
                    type="number"
                    min="0"
                    step="10000"
                    placeholder="Contoh: 600000"
                    value={kosCost}
                    onChange={(e) => setKosCost(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label htmlFor="onb-internet" className="block text-xs font-semibold text-slate-700 mb-1">
                    Internet / Kuota / WiFi (Rp)
                  </label>
                  <input
                    id="onb-internet"
                    type="number"
                    min="0"
                    step="5000"
                    placeholder="Contoh: 100000"
                    value={internetCost}
                    onChange={(e) => setInternetCost(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-white text-slate-900 border border-slate-200 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Total biaya tetap bulanan</span>
                <span className="font-extrabold text-slate-900 tabular-nums">{formatRupiah(totalFixed)}</span>
              </div>
            </div>
          )}
        </motion.div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          {step > 1 ? (
            <MotionButton
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali</span>
            </MotionButton>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <MotionButton
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold shadow-sm shadow-indigo-500/20"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </MotionButton>
          ) : (
            <MotionButton
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold shadow-sm shadow-indigo-500/20"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan &amp; Hitung Batas Harian</span>
            </MotionButton>
          )}
        </div>
      </form>
    </motion.section>
  );
}
