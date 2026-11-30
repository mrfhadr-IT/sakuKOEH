import type { Category, Transaction } from '@/hooks/useDompetku';
import { formatRupiah } from './format';

export interface CategoryBudgetAnalysis {
  id: string;
  name: string;
  icon: string;
  budget: number;
  spent: number;
  remaining: number;
  pct: number;
  burnRateStatus: 'terlalu-cepat' | 'sesuai' | 'hemat';
  enoughUntilEndOfPeriod: boolean;
  projectedEndSpend: number;
  note: string;
}

export interface CategoryTransferSuggestion {
  id: string;
  fromCatId: string;
  fromCatName: string;
  toCatId: string;
  toCatName: string;
  amount: number;
  reason: string;
}

export function analyzeCategoryBudgets(
  cats: Category[],
  tx: Transaction[],
  monthKey: string,
  hariBerjalan: number,
  totalHariPeriode: number
): {
  analyses: CategoryBudgetAnalysis[];
  suggestions: CategoryTransferSuggestion[];
} {
  const periodProgress = Math.max(0.05, Math.min(1, hariBerjalan / Math.max(1, totalHariPeriode)));
  const monthOutTx = tx.filter((t) => t.type !== 'in' && t.d.startsWith(monthKey));

  const analyses: CategoryBudgetAnalysis[] = cats.map((c) => {
    const spent = monthOutTx.filter((t) => t.c === c.id).reduce((s, t) => s + t.a, 0);
    const remaining = c.b - spent;
    const pct = c.b > 0 ? Math.round((spent / c.b) * 100) : 0;
    const projectedEndSpend = Math.round(spent / periodProgress);
    const enoughUntilEndOfPeriod = c.b === 0 ? spent === 0 : projectedEndSpend <= c.b;

    let burnRateStatus: CategoryBudgetAnalysis['burnRateStatus'] = 'sesuai';
    let note = 'Penggunaan anggaran berjalan sesuai tempo periode.';

    if (c.b > 0 && (spent > c.b || (pct >= 60 && pct / 100 > periodProgress + 0.2))) {
      burnRateStatus = 'terlalu-cepat';
      note =
        spent > c.b
          ? `Melebihi anggaran sebesar ${formatRupiah(spent - c.b)}.`
          : `Terpakai ${pct}% pada ${Math.round(periodProgress * 100)}% periode berjalan — berisiko habis sebelum akhir periode.`;
    } else if (c.b > 0 && pct / 100 < periodProgress * 0.6 && remaining > 50_000) {
      burnRateStatus = 'hemat';
      note = `Masih tersisa ${formatRupiah(remaining)} (${100 - pct}%), berpotensi surplus untuk dialihkan.`;
    }

    return {
      id: c.id,
      name: c.n,
      icon: c.ic,
      budget: c.b,
      spent,
      remaining,
      pct,
      burnRateStatus,
      enoughUntilEndOfPeriod,
      projectedEndSpend,
      note,
    };
  });

  // Cari pasangan kategori defisit/terlalu-cepat dan kategori surplus/hemat
  const needingHelp = analyses.filter((a) => a.burnRateStatus === 'terlalu-cepat' && a.budget > 0);
  const donors = analyses
    .filter((a) => a.burnRateStatus === 'hemat' && a.remaining >= 50_000)
    .sort((a, b) => b.remaining - a.remaining);

  const suggestions: CategoryTransferSuggestion[] = [];
  if (needingHelp.length > 0 && donors.length > 0) {
    const target = needingHelp[0];
    const donor = donors[0];
    const neededAmt = Math.max(50_000, target.projectedEndSpend - target.budget);
    const maxTransfer = Math.floor((donor.remaining * 0.5) / 10_000) * 10_000;
    const transferAmt = Math.min(maxTransfer, neededAmt);

    if (transferAmt >= 20_000) {
      suggestions.push({
        id: `${donor.id}->${target.id}`,
        fromCatId: donor.id,
        fromCatName: donor.name,
        toCatId: target.id,
        toCatName: target.name,
        amount: transferAmt,
        reason: `Kategori "${target.name}" terpakai ${target.pct}% dan berisiko kurang, sedangkan "${donor.name}" masih memiliki sisa ${formatRupiah(donor.remaining)}.`,
      });
    }
  }

  return { analyses, suggestions };
}
