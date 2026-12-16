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

export interface DefaultExpenseCategory {
  id: string;
  n: string;
  s: string;
  ic: string;
  b: number;
  c: string;
}

export interface DefaultIncomeCategory {
  id: string;
  n: string;
  ic: string;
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

export const DEFAULT_EXPENSE_CATEGORIES: Record<AppCategory, DefaultExpenseCategory[]> = {
  umkm: [
    { id: 'bahan', n: 'Bahan Baku', s: 'Stok & Supplier', ic: '📦', b: 0, c: '#059669' },
    { id: 'operasional', n: 'Operasional', s: 'Listrik, Gas & Sewa', ic: '⚡', b: 0, c: '#0d9488' },
    { id: 'gaji', n: 'Gaji Karyawan', s: 'Upah & Lembur', ic: '👥', b: 0, c: '#0284c7' },
    { id: 'marketing', n: 'Promosi & Iklan', s: 'Sosmed & Kemasan', ic: '📣', b: 0, c: '#7c3aed' },
    { id: 'lain_umkm', n: 'Lain-lain Usaha', s: 'Biaya Tak Terduga', ic: '🧾', b: 0, c: '#64748b' },
  ],
  pelajar: [
    { id: 'makan', n: 'Makan', s: 'Warteg, kantin & lauk harian', ic: '🍴', b: 0, c: '#059669' },
    { id: 'jajan', n: 'Jajan & Kafe', s: 'Kopi, snack & minuman', ic: '☕', b: 0, c: '#d97706' },
    { id: 'kuliah', n: 'Kuliah', s: 'Fotokopi, modul & alat tulis', ic: '📘', b: 0, c: '#0284c7' },
    { id: 'transport', n: 'Transportasi', s: 'Perjalanan harian & ojek', ic: '🚆', b: 0, c: '#0d9488' },
    { id: 'kos', n: 'Kos', s: 'Sewa kamar, listrik & internet', ic: '🏠', b: 0, c: '#047857' },
    { id: 'belanja', n: 'Belanja', s: 'Kebutuhan & perlengkapan pribadi', ic: '🛍', b: 0, c: '#475569' },
  ],
  keluarga: [
    { id: 'dapur', n: 'Belanja Dapur', s: 'Sembako & Masak', ic: '🛒', b: 0, c: '#d97706' },
    { id: 'tagihan', n: 'Tagihan Rutin', s: 'Listrik, Air & WiFi', ic: '💡', b: 0, c: '#ea580c' },
    { id: 'sekolah', n: 'Pendidikan Anak', s: 'SPP & Perlengkapan', ic: '🎒', b: 0, c: '#2563eb' },
    { id: 'kesehatan', n: 'Kesehatan', s: 'Obat & Asuransi', ic: '🏥', b: 0, c: '#dc2626' },
    { id: 'keluarga_lain', n: 'Rekreasi & Lainnya', s: 'Akhir Pekan', ic: '🏡', b: 0, c: '#65a30d' },
  ],
};

export const DEFAULT_INCOME_CATEGORIES: Record<AppCategory, DefaultIncomeCategory[]> = {
  umkm: [
    { id: 'penjualan', n: 'Penjualan Produk', ic: '🛍️' },
    { id: 'jasa', n: 'Pendapatan Jasa', ic: '🛠️' },
    { id: 'modal', n: 'Tambahan Modal', ic: '🏦' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
  pelajar: [
    { id: 'kiriman', n: 'Kiriman Ortu', ic: '💵' },
    { id: 'gaji', n: 'Gaji / Part-time', ic: '💼' },
    { id: 'beasiswa', n: 'Beasiswa', ic: '🎓' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
  keluarga: [
    { id: 'gaji_utama', n: 'Gaji Bulanan', ic: '💼' },
    { id: 'usaha_sampingan', n: 'Usaha Sampingan', ic: '🏡' },
    { id: 'bonus', n: 'Bonus / THR', ic: '🎁' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
};

export const ALL_CATEGORIES: AppCategory[] = ['umkm', 'pelajar', 'keluarga'];

/** Mendapatkan konfigurasi kategori, fallback ke UMKM */
export function getCategoryConfig(category: AppCategory | null | undefined): CategoryConfig {
  return CATEGORY_CONFIG[category ?? 'umkm'];
}

/**
 * Klasifikasikan deskripsi transaksi ke category_id + nama kategori yang sesuai dengan mode aktif.
 * Menggunakan kata kunci bahasa Indonesia yang umum tanpa mengarang data.
 */
export function classifyTransactionCategory(
  type: 'income' | 'expense',
  description: string,
  mode: AppCategory = 'pelajar'
): { id: string; label: string } {
  const text = description.toLowerCase();

  if (type === 'income') {
    const incList = DEFAULT_INCOME_CATEGORIES[mode];
    const findInc = (id: string) => {
      const found = incList.find((c) => c.id === id);
      return found ? { id: found.id, label: found.n } : { id: incList[incList.length - 1].id, label: incList[incList.length - 1].n };
    };

    if (mode === 'umkm') {
      if (/jual|penjualan|order|omzet|kasir|pembeli|laku/.test(text)) return findInc('penjualan');
      if (/jasa|freelance|servis|desain|konsultasi|proyek/.test(text)) return findInc('jasa');
      if (/modal|investasi|pinjaman|suntikan/.test(text)) return findInc('modal');
      return findInc('lain');
    }

    if (mode === 'keluarga') {
      if (/gaji|bulanan|upah|honor/.test(text)) return findInc('gaji_utama');
      if (/freelance|usaha|jualan|sampingan|proyek|order/.test(text)) return findInc('usaha_sampingan');
      if (/bonus|thr|hadiah|cashback|komisi|insentif/.test(text)) return findInc('bonus');
      return findInc('lain');
    }

    // pelajar
    if (/ortu|orang tua|ibu|ayah|mama|papa|kiriman|uang saku|saku/.test(text)) return findInc('kiriman');
    if (/beasiswa|kip|bantuan pendidikan/.test(text)) return findInc('beasiswa');
    if (/gaji|freelance|part[\s-]?time|magang|kerja|proyek|honor|upah/.test(text)) return findInc('gaji');
    return findInc('lain');
  }

  // Expense classification
  const expList = DEFAULT_EXPENSE_CATEGORIES[mode];
  const findExp = (id: string) => {
    const found = expList.find((c) => c.id === id);
    return found ? { id: found.id, label: found.n } : { id: expList[expList.length - 1].id, label: expList[expList.length - 1].n };
  };

  if (mode === 'umkm') {
    if (/bahan|stok|supplier|tepung|gula|minyak|beras|kemasan|plastik|kardus/.test(text)) return findExp('bahan');
    if (/gaji|upah|lembur|karyawan|pegawai/.test(text)) return findExp('gaji');
    if (/iklan|ads|promo|marketing|endorse|spanduk|brosur/.test(text)) return findExp('marketing');
    if (/listrik|token|air|pdam|wifi|internet|sewa|bensin|transport|gas|operasional|parkir|makan/.test(text)) return findExp('operasional');
    return findExp('lain_umkm');
  }

  if (mode === 'keluarga') {
    if (/dapur|sembako|sayur|beras|minyak|telur|ikan|daging|ayam|makan|sarapan|masak|lauk|kopi|jajan/.test(text)) return findExp('dapur');
    if (/listrik|token|pln|air|pdam|wifi|internet|indihome|gas|cicilan|sewa|kontrakan|tagihan|pulsa|kuota/.test(text)) return findExp('tagihan');
    if (/spp|sekolah|buku|les|kursus|seragam|kuliah|uang pangkal/.test(text)) return findExp('sekolah');
    if (/obat|apotek|dokter|klinik|rumah sakit|rs|bpjs|asuransi|vitamin|periksa/.test(text)) return findExp('kesehatan');
    return findExp('keluarga_lain');
  }

  // pelajar
  if (/kopi|coffee|kafe|cafe|jajan|cemilan|snack|boba|teh|es |es$|martabak|seblak|ice cream|eskrim|starbucks|janji jiwa|kenangan/.test(text)) {
    return findExp('jajan');
  }
  if (/makan|sarapan|siang|malam|nasi|warteg|ayam|bakso|mie|soto|sate|padang|geprek|lauk|kantin/.test(text)) {
    return findExp('makan');
  }
  if (/bensin|pertalite|pertamax|bbm|ojol|gojek|grab|maxim|krl|mrt|lrt|bus|transjakarta|angkot|parkir|tol|transport|kereta|tiket/.test(text)) {
    return findExp('transport');
  }
  if (/kuliah|fotokopi|print|jilid|buku|modul|atk|pulpen|kampus|tugas|skripsi|ukt/.test(text)) {
    return findExp('kuliah');
  }
  if (/kos|kost|sewa kamar|indekos|kontrakan|wifi|internet|kuota|token|listrik|air|pdam/.test(text)) {
    return findExp('kos');
  }
  return findExp('belanja');
}
