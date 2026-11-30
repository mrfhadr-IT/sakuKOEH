'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AddSubscriptionButton({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingDay, setBillingDay] = useState('1');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    await supabase.from('subscriptions').insert({
      user_id: userId,
      name: name.trim(),
      amount: parseInt(amount, 10) || 0,
      billing_day: Math.min(28, Math.max(1, parseInt(billingDay, 10) || 1)),
    });
    setLoading(false);
    setOpen(false);
    setName(''); setAmount(''); setBillingDay('1');
    router.refresh();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700">
        <Plus className="w-3.5 h-3.5" /> Tambah Langganan
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Tambah Langganan</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nama Layanan</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Spotify, Paket Data, Netflix" className="input-field" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Biaya/Bulan (Rp)</label>
                  <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="54900" className="input-field" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Tanggal Tagih (1–28)</label>
                  <input type="number" min="1" max="28" value={billingDay} onChange={(e) => setBillingDay(e.target.value)} className="input-field" required />
                </div>
              </div>
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Langganan
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export function DeleteSubscriptionButton({ id }: { id: string }) {
  const router = useRouter();
  const supabase = createClient();
  const handleDelete = async () => {
    await supabase.from('subscriptions').delete().eq('id', id);
    router.refresh();
  };
  return (
    <button type="button" onClick={handleDelete} aria-label="Hapus langganan" className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg">
      <Trash2 className="w-4 h-4" />
    </button>
  );
}
