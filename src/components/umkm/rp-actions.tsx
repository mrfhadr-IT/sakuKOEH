'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AddReceivablePayableButton({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'receivable' | 'payable'>('receivable');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(amount, 10);
    if (!partyName.trim() || !val || val <= 0) return;
    setLoading(true);
    await supabase.from('receivables_payables').insert({
      user_id: userId,
      type,
      party_name: partyName.trim(),
      amount: val,
      due_date: dueDate || null,
      note: note.trim() || null,
    });
    setLoading(false);
    setOpen(false);
    setPartyName(''); setAmount(''); setDueDate(''); setNote('');
    router.refresh();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700">
        <Plus className="w-3.5 h-3.5" /> Catat Utang/Piutang
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Catat Utang / Piutang</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setType('receivable')} className={`py-2 rounded-xl text-xs font-semibold border ${type === 'receivable' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-gray-200 text-gray-600'}`}>
                  Piutang (Pelanggan Hutang)
                </button>
                <button type="button" onClick={() => setType('payable')} className={`py-2 rounded-xl text-xs font-semibold border ${type === 'payable' ? 'bg-red-50 border-red-500 text-red-700' : 'border-gray-200 text-gray-600'}`}>
                  Utang Usaha
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nama Pelanggan / Supplier</label>
                <input type="text" value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Contoh: Toko Berkah" className="input-field" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nominal (Rp)</label>
                  <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-field" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Jatuh Tempo</label>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Catatan (opsional)</label>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="input-field" />
              </div>
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-emerald-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export function SettleButton({ id, amount }: { id: string; amount: number }) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState(false);

  const settle = async () => {
    setBusy(true);
    await supabase.from('receivables_payables').update({ is_settled: true, paid_amount: amount }).eq('id', id);
    setBusy(false);
    router.refresh();
  };

  return (
    <button type="button" disabled={busy} onClick={settle} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100">
      <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
    </button>
  );
}
