'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';

interface CategoryOption {
  id: string;
  name: string;
}

interface Props {
  userId: string;
  activeCategory: AppCategory;
  monthYear: string;
  expenseCategories: CategoryOption[];
}

export default function BudgetForm({ userId, activeCategory, monthYear, expenseCategories }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const config = getCategoryConfig(activeCategory);

  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(expenseCategories[0]?.id ?? '');
  const [limitAmount, setLimitAmount] = useState('');
  const [thresholdPct, setThresholdPct] = useState('80');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const limit = parseInt(limitAmount, 10);
    if (!categoryId || !limit || limit <= 0) {
      setError('Pilih kategori dan masukkan batas anggaran > 0.');
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.from('budgets').upsert({
      user_id: userId,
      app_category: activeCategory,
      category_id: categoryId,
      month_year: monthYear,
      limit_amount: limit,
      alert_threshold_pct: parseInt(thresholdPct, 10) || 80,
    }, { onConflict: 'user_id,app_category,category_id,month_year' });

    setLoading(false);
    if (err) {
      setError('Gagal menyimpan anggaran.');
      return;
    }
    setOpen(false);
    setLimitAmount('');
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true); }}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-xl ${config.accentColor} hover:opacity-95`}
      >
        <Plus className="w-3.5 h-3.5" /> Atur Anggaran
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Atur Anggaran Bulanan</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Kategori Pengeluaran</label>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-field">
                  {expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Batas Anggaran (Rp)</label>
                <input type="number" min="1" value={limitAmount} onChange={(e) => setLimitAmount(e.target.value)} placeholder="Contoh: 1000000" className="input-field" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Peringatan di (%)</label>
                <input type="number" min="10" max="100" value={thresholdPct} onChange={(e) => setThresholdPct(e.target.value)} className="input-field" />
              </div>
              {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
              <button type="submit" disabled={loading} className={`w-full flex items-center justify-center gap-2 py-2.5 ${config.accentColor} text-white font-semibold rounded-xl`}>
                {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Anggaran
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
