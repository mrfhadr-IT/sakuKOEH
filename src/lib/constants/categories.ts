import type { AppCategory } from '@/types/database';

export interface CategoryConfig {
  id: AppCategory;
  label: string;
  description: string;
  accentColor: string;        // Tailwind class (bg-*)
  accentTextColor: string;    // Tailwind class (text-*)
  accentBorderColor: string;  // Tailwind class (border-*)
  accentLightBg: string;      // Tailwind class (bg-*-50)
  hexColor: string;           // Hex untuk inline style jika diperlukan
  icon: string;               // nama ikon lucide-react
  dashboardRoute: string;
}

export const CATEGORY_CONFIG: Record<AppCategory, CategoryConfig> = {
  umkm: {
    id: 'umkm',
    label: 'UMKM',
    description: 'Kelola keuangan usaha mikro, kecil, dan menengah Anda',
    accentColor: 'bg-emerald-600',
    accentTextColor: 'text-emerald-600',
    accentBorderColor: 'border-emerald-600',
    accentLightBg: 'bg-emerald-50',
    hexColor: '#059669',
    icon: 'store',
    dashboardRoute: '/dashboard/umkm',
  },
  pelajar: {
    id: 'pelajar',
    label: 'Pelajar',
    description: 'Atur uang saku dan tabungan mahasiswa / pelajar',
    accentColor: 'bg-indigo-600',
    accentTextColor: 'text-indigo-600',
    accentBorderColor: 'border-indigo-600',
    accentLightBg: 'bg-indigo-50',
    hexColor: '#4F46E5',
    icon: 'graduation-cap',
    dashboardRoute: '/dashboard/pelajar',
  },
  keluarga: {
    id: 'keluarga',
    label: 'Rumah Tangga',
    description: 'Rencanakan keuangan rumah tangga bersama-sama',
    accentColor: 'bg-amber-600',
    accentTextColor: 'text-amber-600',
    accentBorderColor: 'border-amber-600',
    accentLightBg: 'bg-amber-50',
    hexColor: '#D97706',
    icon: 'home',
    dashboardRoute: '/dashboard/keluarga',
  },
};

export const ALL_CATEGORIES: AppCategory[] = ['umkm', 'pelajar', 'keluarga'];

/** Mendapatkan konfigurasi kategori, fallback ke UMKM */
export function getCategoryConfig(category: AppCategory | null | undefined): CategoryConfig {
  return CATEGORY_CONFIG[category ?? 'umkm'];
}
