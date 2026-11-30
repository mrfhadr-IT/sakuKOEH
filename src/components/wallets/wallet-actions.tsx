'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, ArrowLeftRight, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AppCategory, WalletType } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { formatRupiah } from '@/lib/finance/format';

interface WalletItem {
  id: string;
  name: string;
  balance: number;
}

interface Props {
  userId: string;
  activeCategory: AppCategory;
  wallets: WalletItem[];
}

export default function WalletActions({ userId, activeCategory, wallets }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const config = getCategoryConfig(activeCategory);

  const [mode, setMode] = useState<'add' | 'transfer' | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('cash');
  const [balance, setBalance] = useState('0');

  // Transfer state
  const [fromId, setFromId] = useState(wallets[0]?.id ?? '');
  const [toId, setToId] = useState(wallets[1]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Nama dompet wajib diisi.'); return; }
    setLoading(true);
    const { error: err } = await supabase.from('wallets').insert({
      user_id: userId,
      app_category: activeCategory,
      name: name.trim(),
      type,
      balance: parseInt(balance, 10) || 0,
    });
    setLoading(false);
    if (err) { setError('Gagal menambah dompet.'); return; }
    setMode(null);
    setName('');
    setBalance('0');
    router.refresh();
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseInt(amount, 10);
    if (!parsed || parsed <= 0) { setError('Nominal transfer harus lebih dari 0.'); return; }
    if (!fromId || !toId || fromId === toId) { setError('Pilih dompet asal dan tujuan yang berbeda.'); return; }
    setLoading(true);
    const { error: err } = await supabase.rpc('create_transaction_and_update_wallet', {
      p_user_id: userId,
      p_app_category: activeCategory,
      p_wallet_id: fromId,
      p_to_wallet_id: toId,
      p_category_id: null,
      p_type: 'transfer',
      p_amount: parsed,
      p_transaction_date: new Date().toISOString().slice(0, 10),
      p_note: note.trim() || 'Transfer antar dompet',
      p_receipt_path: null,
    });
    setLoading(false);
    if (err) { setError(err.message || 'Gagal melakukan transfer.'); return; }
    setMode(null);
    setAmount('');
    setNote('');
    router.refresh();
  };

  return (
    <>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { setError(null); setMode('add'); }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-xl ${config.accentColor} hover:opacity-95`}
        >
          <Plus className="w-3.5 h-3.5" /> Tambah Dompet
        </button>
        {wallets.length >= 2 && (
          <button
            type="button"
            onClick={() => { setError(null); setFromId(wallets[0].id); setToId(wallets[1].id); setMode('transfer'); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
          </button>
        )}
      </div>

      {mode && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">
                {mode === 'add' ? 'Tambah Dompet Baru' : 'Transfer Antar Dompet'}
              </h2>
              <button type="button" onClick={() => setMode(null)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            {mode === 'add' ? (
              <form onSubmit={handleAddWallet} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nama Dompet</label>
                  <input type="text" placeholder="Contoh: BCA Usaha, GoPay, Kas Toko" value={name} onChange={(e) => setName(e.target.value)} className="input-field" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Jenis</label>
                  <select value={type} onChange={(e) => setType(e.target.value as WalletType)} className="input-field">
                    <option value="cash">Tunai</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">E-Wallet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Saldo Awal (Rp)</label>
                  <input type="number" min="0" value={balance} onChange={(e) => setBalance(e.target.value)} className="input-field" />
                </div>
                {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <button type="submit" disabled={loading} className={`w-full flex items-center justify-center gap-2 py-2.5 ${config.accentColor} text-white font-semibold rounded-xl`}>
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Dompet
                </button>
              </form>
            ) : (
              <form onSubmit={handleTransfer} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Dari Dompet</label>
                    <select value={fromId} onChange={(e) => setFromId(e.target.value)} className="input-field">
                      {wallets.map((w) => <option key={w.id} value={w.id}>{w.name} ({formatRupiah(w.balance)})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Ke Dompet</label>
                    <select value={toId} onChange={(e) => setToId(e.target.value)} className="input-field">
                      {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nominal Transfer (Rp)</label>
                  <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Contoh: 250000" className="input-field" required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Catatan (opsional)</label>
                  <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Tarik tunai" className="input-field" />
                </div>
                {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <button type="submit" disabled={loading} className={`w-full flex items-center justify-center gap-2 py-2.5 ${config.accentColor} text-white font-semibold rounded-xl`}>
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />} Proses Transfer
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
