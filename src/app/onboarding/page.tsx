'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/lib/firebase/AuthContext';
import { upsertUserCategory, addWallet } from '@/lib/firebase/db';
import { Loader2, ChevronRight } from 'lucide-react';
import {
  OnboardingUmkmSchema, type OnboardingUmkm,
  OnboardingPelajarSchema, type OnboardingPelajar,
  OnboardingKeluargaSchema, type OnboardingKeluarga,
} from '@/lib/schemas';
import type { AppCategory } from '@/types/database';

type OnboardingData = OnboardingUmkm | OnboardingPelajar | OnboardingKeluarga;

// ── Komponen input Rupiah dengan prefix Rp dan pemisah titik ──────────────────
function RupiahInput({
  value,
  onChange,
  placeholder,
  required,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const formatted = value ? Number(value.replace(/\D/g, '')).toLocaleString('id-ID') : '';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    onChange(raw);
  };

  return (
    <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-transparent bg-white">
      <span className="px-3 py-2.5 text-sm font-semibold text-gray-500 bg-gray-50 border-r border-gray-200 select-none">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={handleChange}
        placeholder={placeholder ?? '0'}
        required={required}
        className="flex-1 px-3 py-2.5 text-sm text-gray-900 outline-none bg-white"
      />
    </div>
  );
}

export default function OnboardingPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>}>
      <OnboardingPage />
    </Suspense>
  );
}

function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const category = (searchParams.get('category') ?? 'umkm') as AppCategory;
  const { user, loading: authLoading } = useAuth();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const umkmForm = useForm<OnboardingUmkm>({ resolver: zodResolver(OnboardingUmkmSchema) });
  const pelajarForm = useForm<OnboardingPelajar>({ resolver: zodResolver(OnboardingPelajarSchema) });
  const keluargaForm = useForm<OnboardingKeluarga>({ resolver: zodResolver(OnboardingKeluargaSchema) });

  const steps = {
    umkm: [
      { title: 'Jenis Usaha', subtitle: 'Apa jenis usaha Anda?' },
      { title: 'Estimasi Omzet', subtitle: 'Berapa kira-kira omzet per bulan?' },
      { title: 'Jumlah Produk', subtitle: 'Berapa produk yang Anda jual saat ini?' },
    ],
    pelajar: [
      { title: 'Uang Saku', subtitle: 'Berapa uang saku/kiriman bulanan Anda?' },
      { title: 'Biaya Kos', subtitle: 'Berapa biaya kos/kontrakan per bulan?' },
      { title: 'Target & Jadwal', subtitle: 'Target tabungan & tanggal kiriman berikutnya' },
    ],
    keluarga: [
      { title: 'Anggota Keluarga', subtitle: 'Berapa orang dalam keluarga Anda?' },
      { title: 'Penghasilan', subtitle: 'Total penghasilan keluarga per bulan' },
      { title: 'Data Anak', subtitle: 'Jumlah anak & perkiraan biaya sekolah' },
    ],
  };

  const currentSteps = steps[category];
  const totalSteps = currentSteps.length;

  // Tunggu auth selesai load sebelum render form
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  // Kalau tidak ada user setelah auth selesai, redirect ke masuk
  if (!user) {
    router.replace('/masuk');
    return null;
  }

  const handleFinish = async (data: OnboardingData) => {
    setLoading(true);
    setError(null);
    try {
      await upsertUserCategory(user.uid, category, {
        onboarding_completed: true,
        onboarding_data: data,
      });

      const defaultWallets = {
        umkm: [{ name: 'Kas Usaha', type: 'cash' as const }, { name: 'Rekening Usaha', type: 'bank' as const }],
        pelajar: [{ name: 'Dompet', type: 'cash' as const }, { name: 'E-Wallet', type: 'ewallet' as const }],
        keluarga: [{ name: 'Rekening Keluarga', type: 'bank' as const }, { name: 'Kas Rumah', type: 'cash' as const }],
      };
      for (const w of defaultWallets[category]) {
        await addWallet(user.uid, { ...w, balance: 0, app_category: category });
      }

      // Simpan ke localStorage agar dashboard redirect langsung tanpa roundtrip Firestore
      localStorage.setItem('sakukita.active_category', category);
      router.push('/dashboard');
    } catch {
      setError('Gagal menyimpan data. Coba lagi.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Progress */}
        <div className="mb-6">
          <div className="flex justify-between text-xs text-gray-400 mb-2">
            <span>Langkah {step + 1} dari {totalSteps}</span>
            <span>{Math.round(((step + 1) / totalSteps) * 100)}%</span>
          </div>
          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h1 className="text-lg font-bold text-gray-900 mb-1">{currentSteps[step].title}</h1>
          <p className="text-sm text-gray-500 mb-6">{currentSteps[step].subtitle}</p>

          {category === 'umkm' && (
            <UmkmStepForm step={step} form={umkmForm} onNext={() => setStep((s) => s + 1)} onFinish={umkmForm.handleSubmit(handleFinish)} />
          )}
          {category === 'pelajar' && (
            <PelajarStepForm step={step} form={pelajarForm} onNext={() => setStep((s) => s + 1)} onFinish={pelajarForm.handleSubmit(handleFinish)} />
          )}
          {category === 'keluarga' && (
            <KeluargaStepForm step={step} form={keluargaForm} onNext={() => setStep((s) => s + 1)} onFinish={keluargaForm.handleSubmit(handleFinish)} />
          )}

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

          {loading && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Menyiapkan akun Anda...
            </div>
          )}
        </div>

        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="w-full mt-3 text-sm text-gray-400 hover:text-gray-600 py-2 transition-colors">
            ← Kembali
          </button>
        )}
      </div>
    </div>
  );
}

// ── Sub-form UMKM ──
function UmkmStepForm({ step, form, onNext, onFinish }: { step: number; form: ReturnType<typeof useForm<OnboardingUmkm>>; onNext: () => void; onFinish: () => void }) {
  const { register, setValue, watch, trigger, formState: { errors } } = form;
  const handleNext = async () => {
    const fields: (keyof OnboardingUmkm)[][] = [['business_type'], ['monthly_revenue_estimate'], ['product_count']];
    const valid = await trigger(fields[step]);
    if (valid) step < 2 ? onNext() : onFinish();
  };
  return (
    <div className="space-y-4">
      {step === 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jenis Usaha</label>
          <input type="text" placeholder="Contoh: Warung makan, Konveksi, Toko kelontong" className="input-field" {...register('business_type')} />
          {errors.business_type && <p className="mt-1 text-xs text-red-600">{errors.business_type.message}</p>}
        </div>
      )}
      {step === 1 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Estimasi Omzet per Bulan</label>
          <RupiahInput
            value={String(watch('monthly_revenue_estimate') ?? '')}
            onChange={(val) => setValue('monthly_revenue_estimate', Number(val) as never)}
            placeholder="5.000.000"
            required
          />
          <p className="mt-1 text-xs text-gray-400">Perkiraan saja, bisa diubah nanti</p>
        </div>
      )}
      {step === 2 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jumlah Produk / Jenis Dagangan</label>
          <input type="number" min="0" placeholder="Contoh: 5" className="input-field" {...register('product_count')} />
        </div>
      )}
      <NextButton onClick={handleNext} isLast={step === 2} />
    </div>
  );
}

// ── Sub-form Pelajar ──
function PelajarStepForm({ step, form, onNext, onFinish }: { step: number; form: ReturnType<typeof useForm<OnboardingPelajar>>; onNext: () => void; onFinish: () => void }) {
  const { register, setValue, watch, trigger, formState: { errors } } = form;
  const handleNext = async () => {
    const fields: (keyof OnboardingPelajar)[][] = [['monthly_allowance'], ['boarding_cost'], ['savings_target', 'allowance_day']];
    const valid = await trigger(fields[step]);
    if (valid) step < 2 ? onNext() : onFinish();
  };
  return (
    <div className="space-y-4">
      {step === 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Uang Saku / Kiriman Bulanan</label>
          <RupiahInput
            value={String(watch('monthly_allowance') ?? '')}
            onChange={(val) => setValue('monthly_allowance', Number(val) as never)}
            placeholder="1.500.000"
            required
          />
          {errors.monthly_allowance && <p className="mt-1 text-xs text-red-600">{errors.monthly_allowance.message}</p>}
        </div>
      )}
      {step === 1 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Biaya Kos / Kontrakan per Bulan</label>
          <RupiahInput
            value={String(watch('boarding_cost') ?? '')}
            onChange={(val) => setValue('boarding_cost', Number(val) as never)}
            placeholder="500.000 (isi 0 jika tidak ada)"
          />
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target Tabungan</label>
            <RupiahInput
              value={String(watch('savings_target') ?? '')}
              onChange={(val) => setValue('savings_target', Number(val) as never)}
              placeholder="500.000 (isi 0 jika belum ada)"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Kiriman Berikutnya</label>
            <input type="number" min="1" max="31" placeholder="Tanggal (1-31), Contoh: 1" className="input-field" {...register('allowance_day')} />
            <p className="mt-1 text-xs text-gray-400">Digunakan untuk menghitung batas pengeluaran harian</p>
            {errors.allowance_day && <p className="mt-1 text-xs text-red-600">{errors.allowance_day.message}</p>}
          </div>
        </div>
      )}
      <NextButton onClick={handleNext} isLast={step === 2} />
    </div>
  );
}

// ── Sub-form Keluarga ──
function KeluargaStepForm({ step, form, onNext, onFinish }: { step: number; form: ReturnType<typeof useForm<OnboardingKeluarga>>; onNext: () => void; onFinish: () => void }) {
  const { register, setValue, watch, trigger, formState: { errors } } = form;
  const handleNext = async () => {
    const fields: (keyof OnboardingKeluarga)[][] = [['member_count'], ['monthly_income'], ['children_count', 'school_cost']];
    const valid = await trigger(fields[step]);
    if (valid) step < 2 ? onNext() : onFinish();
  };
  return (
    <div className="space-y-4">
      {step === 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Jumlah Anggota Keluarga</label>
          <input type="number" min="1" max="20" placeholder="Contoh: 4" className="input-field" {...register('member_count')} />
          {errors.member_count && <p className="mt-1 text-xs text-red-600">{errors.member_count.message}</p>}
        </div>
      )}
      {step === 1 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Total Penghasilan Keluarga per Bulan</label>
          <RupiahInput
            value={String(watch('monthly_income') ?? '')}
            onChange={(val) => setValue('monthly_income', Number(val) as never)}
            placeholder="8.000.000"
            required
          />
          <p className="mt-1 text-xs text-gray-400">Gabungkan semua sumber penghasilan keluarga</p>
          {errors.monthly_income && <p className="mt-1 text-xs text-red-600">{errors.monthly_income.message}</p>}
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Jumlah Anak</label>
            <input type="number" min="0" max="20" placeholder="Contoh: 2 (isi 0 jika belum punya anak)" className="input-field" {...register('children_count')} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Perkiraan Biaya Sekolah per Bulan</label>
            <RupiahInput
              value={String(watch('school_cost') ?? '')}
              onChange={(val) => setValue('school_cost', Number(val) as never)}
              placeholder="1.500.000 (total semua anak)"
            />
          </div>
        </div>
      )}
      <NextButton onClick={handleNext} isLast={step === 2} />
    </div>
  );
}

function NextButton({ onClick, isLast }: { onClick: () => void; isLast: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors mt-2">
      {isLast ? 'Mulai Gunakan sakuKOEH' : 'Lanjutkan'}
      <ChevronRight className="w-4 h-4" />
    </button>
  );
}
