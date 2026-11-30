'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TrendingUp, GraduationCap, Home, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { upsertUserCategory, addWallet, updateUserProfile } from '@/lib/firebase/db';
import { useAuth } from '@/lib/firebase/AuthContext';
import { getCategoryConfig } from '@/lib/constants/categories';
import type { AppCategory } from '@/types/database';

interface Props {
  ownedCategories: AppCategory[];
  localMode?: boolean;
}

const CATEGORIES: {
  id: AppCategory;
  label: string;
  description: string;
  features: string[];
  icon: React.ReactNode;
  gradient: string;
  borderColor: string;
  selectedBg: string;
}[] = [
  {
    id: 'umkm',
    label: 'UMKM / Usaha',
    description: 'Kelola keuangan usaha Anda secara terpisah dari uang pribadi',
    features: ['Hitung HPP & BEP', 'Manajemen stok bahan', 'Catatan utang & piutang', 'Ringkasan laba usaha'],
    icon: <TrendingUp className="w-8 h-8 text-emerald-600" />,
    gradient: 'from-emerald-50 to-green-50',
    borderColor: 'border-emerald-500',
    selectedBg: 'bg-emerald-50',
  },
  {
    id: 'pelajar',
    label: 'Pelajar / Mahasiswa',
    description: 'Atur uang saku agar cukup sampai kiriman berikutnya',
    features: ['Batas pengeluaran harian', 'Deteksi kebocoran (Cost Radar)', 'Split bill teman', 'Target tabungan'],
    icon: <GraduationCap className="w-8 h-8 text-indigo-600" />,
    gradient: 'from-indigo-50 to-blue-50',
    borderColor: 'border-indigo-500',
    selectedBg: 'bg-indigo-50',
  },
  {
    id: 'keluarga',
    label: 'Rumah Tangga',
    description: 'Rencanakan keuangan rumah tangga & pendidikan anak bersama',
    features: ['Reminder SPP anak', 'Kalender tagihan rutin', 'Dana darurat rumah tangga', 'Anggaran belanja bersama'],
    icon: <Home className="w-8 h-8 text-amber-600" />,
    gradient: 'from-amber-50 to-yellow-50',
    borderColor: 'border-amber-500',
    selectedBg: 'bg-amber-50',
  },
];

export default function PilihKategoriClient({ ownedCategories, localMode = false }: Props) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [selected, setSelected] = useState<AppCategory | null>(null);
  const [localOwned, setLocalOwned] = useState<AppCategory[]>(ownedCategories);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!localMode) return;
    try {
      const savedOwned = localStorage.getItem('sakukita.owned_categories');
      if (savedOwned) {
        const parsed = JSON.parse(savedOwned);
        if (Array.isArray(parsed)) setLocalOwned(parsed);
      }
      const active = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      if (active) setSelected(active);
    } catch {
      // ignore storage errors
    }
  }, [localMode]);

  const handlePilih = async () => {
    if (!selected) return;
    setLoading(true);
    setError(null);

    const targetRoute = getCategoryConfig(selected).dashboardRoute;

    if (localMode) {
      localStorage.setItem('sakukita.active_category', selected);
      const nextOwned = Array.from(new Set([...localOwned, selected]));
      localStorage.setItem('sakukita.owned_categories', JSON.stringify(nextOwned));
      router.push(targetRoute);
      return;
    }

    // Tunggu auth selesai
    if (authLoading) return;

    if (!user) {
      router.push('/masuk');
      return;
    }

    if (localOwned.includes(selected)) {
      await updateUserProfile(user.uid, { active_category: selected });
      localStorage.setItem('sakukita.active_category', selected);
      router.push(targetRoute);
      return;
    }

    try {
      await upsertUserCategory(user.uid, selected, { onboarding_completed: false });
      await updateUserProfile(user.uid, { active_category: selected });
      localStorage.setItem('sakukita.active_category', selected);
      router.push(`/onboarding?category=${selected}`);
    } catch {
      setError('Gagal menyimpan pilihan. Coba lagi.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-extrabold text-gray-900">Pilih Kategori Keuangan Anda</h1>
          <p className="text-gray-500 mt-2">
            Setiap kategori memiliki dashboard, fitur inti, dan fitur khusus yang disesuaikan untuk kebutuhan Anda.
          </p>
        </div>

        <div className="space-y-3">
          {CATEGORIES.map((cat) => {
            const alreadyOwned = localOwned.includes(cat.id);
            const isSelected = selected === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelected(cat.id)}
                className={`w-full text-left rounded-2xl border-2 p-5 transition-all ${
                  isSelected
                    ? `${cat.borderColor} ${cat.selectedBg} shadow-md`
                    : 'border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${cat.gradient} flex items-center justify-center flex-shrink-0`}>
                    {cat.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-gray-900">{cat.label}</span>
                      {alreadyOwned && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Sudah aktif
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 mb-2">{cat.description}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {cat.features.map((f) => (
                        <span key={f} className="text-xs text-gray-500">✓ {f}</span>
                      ))}
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />}
                </div>
              </button>
            );
          })}
        </div>

        {error && <p className="mt-4 text-sm text-red-600 text-center">{error}</p>}

        <div className="mt-6">
          <button
            type="button"
            onClick={handlePilih}
            disabled={!selected || loading}
            className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-100"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
            {selected
              ? localMode
                ? `Masuk ke Dashboard ${CATEGORIES.find((c) => c.id === selected)?.label}`
                : localOwned.includes(selected)
                  ? 'Beralih ke Mode Ini'
                  : 'Lanjutkan ke Setup'
              : 'Pilih kategori terlebih dahulu'}
          </button>
        </div>
      </div>
    </div>
  );
}
