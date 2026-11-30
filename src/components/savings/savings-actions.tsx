'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X, PiggyBank } from 'lucide-react';
import { addSaving, updateSaving, deleteSaving } from '@/lib/firebase/db';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';

interface Props {
  userId: string;
  activeCategory: AppCategory;
}

export function AddSavingsButton({ userId, activeCategory }: Props) {
  const router = useRouter();
  const config = getCategoryConfig(activeCategory);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const target = parseInt(targetAmount, 10);
    if (!title.trim() || !target || target <= 0) {
      setError('Isi nama target dan nominal > 0.');
      return;
    }
    setLoading(true);
    try {
      await addSaving(userId, {
        name: title.trim(),
        target_amount: target,
        current_amount: 0,
        app_category: activeCategory,
        deadline: targetDate || null,
      });
      setOpen(false);
      setTitle(''); setTargetAmount(''); setTargetDate('');
      router.refresh();
    } catch {
      setError('Gagal menyimpan target tabungan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true); }}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-xl ${config.accentColor} hover:opacity-95`}
      >
        <Plus className="w-3.5 h-3.5" /> Tambah Target
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Target Tabungan Baru</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nama Target</label>
                <input type="text" placeholder="Contoh: Laptop Baru, Dana Darurat" value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nominal Target (Rp)</label>
                <input type="number" min="1" placeholder="5000000" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} className="input-field" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Target Tanggal (opsional)</label>
                <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="input-field" />
              </div>
              {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
              <button type="submit" disabled={loading} className={`w-full flex items-center justify-center gap-2 py-2.5 ${config.accentColor} text-white font-semibold rounded-xl`}>
                {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Target
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export function DepositSavingsButton({ userId, goalId, currentAmount, targetAmount }: { userId: string; goalId: string; currentAmount: number; targetAmount: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const add = parseInt(amount, 10);
    if (!add || add <= 0) return;
    setLoading(true);
    const nextAmount = currentAmount + add;
    await updateSaving(userId, goalId, {
      current_amount: nextAmount,
    });
    setLoading(false);
    setOpen(false);
    setAmount('');
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100"
      >
        <PiggyBank className="w-3.5 h-3.5" /> Setor
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl p-4 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-gray-900">Tambah Tabungan</h3>
              <button type="button" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleDeposit} className="space-y-3">
              <input type="number" min="1" placeholder="Nominal setor (Rp)" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-field" required />
              <button type="submit" disabled={loading} className="w-full py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5">
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Simpan Setoran
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export function DeleteSavingsButton({ userId, goalId }: { userId: string; goalId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm('Hapus target tabungan ini?')) return;
    setLoading(true);
    await deleteSaving(userId, goalId);
    setLoading(false);
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={loading}
      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-red-50 text-red-700 rounded-lg hover:bg-red-100 disabled:opacity-50"
    >
      {loading && <Loader2 className="w-3 h-3 animate-spin" />} Hapus
    </button>
  );
}
