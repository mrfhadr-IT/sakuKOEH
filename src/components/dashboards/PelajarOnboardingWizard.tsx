'use client';

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Check, Home, Wallet, X } from 'lucide-react';
import { formatRupiah } from '@/lib/finance/format';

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
    <section
      aria-label="Pengaturan awal keuangan pelajar"
      className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-4 sm:p-6 space-y-5"
    >
      {/* Header & Progress */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <span>Langkah {step} dari 3</span>
          </div>
          <h2 className="text-lg font-extrabold text-gray-900">
            Atur Uang Saku Bulanan Anda
          </h2>
          <p className="text-xs text-gray-600">
            Isi 3 data singkat agar batas belanja harian otomatis akurat. Bisa dilewati kapan saja.
          </p>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Lewati</span>
        </button>
      </div>

      {/* Stepper Indicator */}
      <div className="grid grid-cols-3 gap-2" aria-hidden="true">
        {[
          { num: 1, label: 'Uang Saku' },
          { num: 2, label: 'Tgl Kiriman' },
          { num: 3, label: 'Biaya Tetap' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-xl px-3 py-2 text-xs font-bold border flex items-center gap-2 ${
              step === item.num
                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                : step > item.num
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-gray-50 border-gray-200 text-gray-600'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white/80 text-gray-900 inline-flex items-center justify-center text-[11px] font-extrabold flex-shrink-0">
              {step > item.num ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : item.num}
            </span>
            <span className="truncate">{item.label}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleFinish} className="space-y-4">
        {step === 1 && (
          <div className="space-y-3">
            <label htmlFor="onb-allowance" className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Wallet className="w-4 h-4 text-emerald-700" aria-hidden="true" />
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
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <div className="flex flex-wrap gap-2">
              {[1_000_000, 1_500_000, 2_000_000, 2_500_000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAllowance(String(preset))}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                    Number(allowance) === preset
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                  }`}
                >
                  {formatRupiah(preset)}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <label htmlFor="onb-day" className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Calendar className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Tanggal berapa kiriman uang saku biasanya masuk? (1–28)</span>
            </label>
            <input
              id="onb-day"
              type="number"
              min="1"
              max="28"
              value={allowanceDay}
              onChange={(e) => setAllowanceDay(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <div className="flex flex-wrap gap-2">
              {[1, 5, 10, 15, 25].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAllowanceDay(String(d))}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    Number(allowanceDay) === d
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                  }`}
                >
                  Tanggal {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Home className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Biaya tetap bulanan (Kos &amp; Internet)</span>
            </div>
            <p className="text-xs text-gray-600">
              Nominal ini akan otomatis disisihkan dari jatah belanja harian dan disimpan sebagai anggaran kategori Kos. Kosongkan jika sudah dibayar terpisah.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="onb-kos" className="block text-xs font-semibold text-gray-700 mb-1">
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
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="onb-internet" className="block text-xs font-semibold text-gray-700 mb-1">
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
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-gray-700">Total biaya tetap bulanan</span>
              <span className="font-extrabold text-gray-900 tabular-nums">{formatRupiah(totalFixed)}</span>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali</span>
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan &amp; Hitung Batas Harian</span>
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
