import type { AppCategory } from '@/types/database';
import type { Category, Transaction } from '@/hooks/useDompetku';

export type BudgetPriority = 'seimbang' | 'hemat' | 'tabungan' | 'usaha';

export interface SmartBudgetInput {
  category: AppCategory;
  availableFunds: number;
  fixedExpenses: number;
  savingsTarget: number;
  priority: BudgetPriority;
  periodDays: number;
  cats: Category[];
  tx: Transaction[];
}

export interface RecommendedAllocationItem {
  id: string;
  catId?: string;
  name: string;
  icon: string;
  amount: number;
  pct: number;
  reason: string;
  kind: 'wajib' | 'kebutuhan' | 'tabungan' | 'fleksibel' | 'cadangan';
}

export interface SmartBudgetResult {
  totalDana: number;
  items: RecommendedAllocationItem[];
  summaryNote: string;
}

const MODE_WEIGHTS: Record<AppCategory, Record<string, number>> = {
  pelajar: {
    makan: 0.42,
    transport: 0.18,
    kuliah: 0.16,
    jajan: 0.12,
    belanja: 0.12,
  },
  umkm: {
    bahan: 0.45,
    operasional: 0.25,
    gaji: 0.15,
    marketing: 0.08,
    lain_umkm: 0.07,
  },
  keluarga: {
    dapur: 0.40,
    tagihan: 0.24,
    sekolah: 0.18,
    kesehatan: 0.10,
    keluarga_lain: 0.08,
  },
};

export function generateSmartBudgetRecommendation(input: SmartBudgetInput): SmartBudgetResult {
  const totalDana = Math.max(0, Math.round(input.availableFunds));
  if (totalDana === 0) {
    return {
      totalDana: 0,
      items: [],
      summaryNote: 'Masukkan jumlah dana yang tersedia untuk membuat rekomendasi pembagian anggaran.',
    };
  }

  const items: RecommendedAllocationItem[] = [];
  let remaining = totalDana;

  // 1. Prioritaskan Pengeluaran Tetap / Kewajiban Wajib
  const fixedAllocated = Math.min(remaining, Math.max(0, Math.round(input.fixedExpenses)));
  if (fixedAllocated > 0) {
    items.push({
      id: 'rec_fixed',
      name: input.category === 'umkm' ? 'Biaya Tetap & Utang Usaha' : 'Pengeluaran Tetap & Tagihan Wajib',
      icon: '📌',
      amount: fixedAllocated,
      pct: Math.round((fixedAllocated / totalDana) * 100),
      reason: 'Diprioritaskan di awal agar kewajiban tetap (kos/tagihan/sewa) aman terbayar.',
      kind: 'wajib',
    });
    remaining -= fixedAllocated;
  }

  // 2. Hitung Alokasi Tabungan / Dana Darurat berdasarkan target & prioritas
  const prioritySavingBoost = input.priority === 'tabungan' ? 1.2 : input.priority === 'hemat' ? 1.1 : 1.0;
  const desiredSaving =
    input.savingsTarget > 0
      ? Math.round(input.savingsTarget * prioritySavingBoost)
      : Math.round(remaining * (input.priority === 'tabungan' ? 0.25 : 0.12));

  const savingAllocated = Math.min(remaining, Math.max(0, desiredSaving));
  if (savingAllocated > 0) {
    items.push({
      id: 'rec_saving',
      name: input.category === 'umkm' ? 'Cadangan Kas & Pengembangan Usaha' : 'Target Tabungan',
      icon: '🎯',
      amount: savingAllocated,
      pct: Math.round((savingAllocated / totalDana) * 100),
      reason:
        input.savingsTarget > 0
          ? 'Disesuaikan untuk mengejar target tabungan yang Anda tetapkan.'
          : 'Disisihkan otomatis sebagai tabungan rutin periode ini.',
      kind: 'tabungan',
    });
    remaining -= savingAllocated;
  }

  // 3. Sisihkan Dana Cadangan (5-10% dari sisa dana fleksibel, kecuali jika dana sangat minim)
  const reserveRatio = input.priority === 'hemat' ? 0.1 : 0.06;
  const reserveAllocated = remaining >= 50_000 ? Math.min(remaining, Math.round(remaining * reserveRatio)) : 0;
  remaining -= reserveAllocated;

  // 4. Distribusikan sisa dana ke kategori aktif berdasarkan profil mode + prioritas + riwayat transaksi
  const outTx = input.tx.filter((t) => t.type !== 'in');
  const totalHist = outTx.reduce((s, t) => s + t.a, 0);
  const histByCat: Record<string, number> = {};
  for (const t of outTx) {
    histByCat[t.c] = (histByCat[t.c] ?? 0) + t.a;
  }

  const modeWeights = MODE_WEIGHTS[input.category];
  const scoredCats = input.cats.map((c) => {
    let baseWeight = modeWeights[c.id] ?? 1 / Math.max(1, input.cats.length);

    // Penyesuaian berdasarkan prioritas pengguna
    const lowerName = c.n.toLowerCase();
    if (input.priority === 'hemat' && (lowerName.includes('jajan') || lowerName.includes('rekreasi') || lowerName.includes('belanja'))) {
      baseWeight *= 0.65;
    } else if (input.priority === 'usaha' && (c.id === 'bahan' || c.id === 'marketing')) {
      baseWeight *= 1.3;
    }

    // Penyesuaian berdasarkan riwayat transaksi aktual (blend 70% profil + 30% riwayat)
    if (totalHist > 0) {
      const histShare = (histByCat[c.id] ?? 0) / totalHist;
      baseWeight = baseWeight * 0.7 + histShare * 0.3;
    }

    return { cat: c, weight: Math.max(0.05, baseWeight) };
  });

  const weightSum = scoredCats.reduce((s, x) => s + x.weight, 0);
  let distributed = 0;

  scoredCats.forEach((entry, idx) => {
    const isLast = idx === scoredCats.length - 1;
    const share = isLast
      ? Math.max(0, remaining - distributed)
      : Math.round((entry.weight / weightSum) * remaining);
    distributed += share;

    const histAmt = histByCat[entry.cat.id] ?? 0;
    const reason =
      histAmt > 0
        ? `Disesuaikan dengan riwayat belanja ${entry.cat.n} serta prioritas mode ${input.category.toUpperCase()}.`
        : `Proporsi rekomendasi untuk kebutuhan ${entry.cat.n} selama ${input.periodDays} hari.`;

    items.push({
      id: `rec_cat_${entry.cat.id}`,
      catId: entry.cat.id,
      name: entry.cat.n,
      icon: entry.cat.ic,
      amount: share,
      pct: Math.round((share / totalDana) * 100),
      reason,
      kind: idx === 0 ? 'kebutuhan' : 'fleksibel',
    });
  });

  if (reserveAllocated > 0) {
    items.push({
      id: 'rec_reserve',
      name: 'Dana Cadangan Tak Terduga',
      icon: '🛡️',
      amount: reserveAllocated,
      pct: Math.round((reserveAllocated / totalDana) * 100),
      reason: 'Penyangga agar anggaran tidak jebol saat ada kebutuhan mendadak.',
      kind: 'cadangan',
    });
  }

  // Pastikan total alokasi persis sama dengan totalDana
  const sumAllocated = items.reduce((s, i) => s + i.amount, 0);
  if (sumAllocated !== totalDana && items.length > 0) {
    items[0].amount = Math.max(0, items[0].amount + (totalDana - sumAllocated));
  }

  return {
    totalDana,
    items,
    summaryNote: `Rekomendasi dibuat untuk periode ${input.periodDays} hari dengan prioritas "${input.priority}" pada mode ${input.category.toUpperCase()}.`,
  };
}
