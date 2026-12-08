'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X, Loader2, Upload, ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from 'lucide-react';
import { addTransaction } from '@/lib/firebase/db';
import type { AppCategory, TransactionType } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { formatRupiah } from '@/lib/finance/format';

export interface SimpleWallet {
  id: string;
  name: string;
  balance: number;
}

export interface SimpleTxCategory {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
}

interface Props {
  userId: string;
  activeCategory: AppCategory;
  wallets: SimpleWallet[];
  categories: SimpleTxCategory[];
}

const PRESET_AMOUNTS = [10_000, 25_000, 50_000, 100_000];

export default function QuickTransactionSheet({ userId, activeCategory, wallets, categories }: Props) {
  const router = useRouter();
  const config = getCategoryConfig(activeCategory);

  const [open, setOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = categories.filter((c) => c.type === (txType === 'income' ? 'income' : 'expense'));

  const resetForm = () => {
    setAmount(''); setNote(''); setReceiptFile(null); setError(null);
    setTxDate(new Date().toISOString().slice(0, 10));
    if (wallets[0]?.id) setWalletId(wallets[0].id);
    if (wallets[1]?.id) setToWalletId(wallets[1].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseInt(amount, 10);
    if (!parsedAmount || parsedAmount <= 0) { setError('Nominal harus lebih dari 0.'); return; }
    if (!walletId) { setError('Pilih dompet terlebih dahulu.'); return; }
    if (txType === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      setError('Pilih dompet tujuan yang berbeda.'); return;
    }

    setLoading(true);
    try {
      // Upload foto struk ke Firebase Storage jika ada
      let receiptUrl: string | null = null;
      if (receiptFile) {
        const { storage } = await import('@/lib/firebase/config');
        if (storage) {
          const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
          const fileRef = ref(storage, `receipts/${userId}/${crypto.randomUUID()}.${receiptFile.name.split('.').pop()}`);
          await uploadBytes(fileRef, receiptFile);
          receiptUrl = await getDownloadURL(fileRef);
        }
      }

      await addTransaction(userId, {
        type: txType,
        amount: parsedAmount,
        note: note.trim() || null,
        category_id: txType === 'transfer' ? null : (categoryId || filteredCategories[0]?.id || null),
        wallet_id: walletId,
        to_wallet_id: txType === 'transfer' ? toWalletId : null,
        app_category: activeCategory,
        transaction_date: txDate,
        receipt_url: receiptUrl,
      });

      setOpen(false);
      router.refresh();
    } catch {
      setError('Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => { resetForm(); setOpen(true); }} aria-label="Catat transaksi cepat"
        className={`fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 w-14 h-14 rounded-full ${config.accentColor} text-white shadow-lg flex items-center justify-center hover:opacity-95 active:scale-95 transition-all`}>
        <Plus className="w-7 h-7" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white rounded-t-3xl md:rounded-2xl p-5 max-h-[90dvh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">Catat Transaksi Cepat</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            {wallets.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-gray-600 mb-3">Anda belum memiliki dompet pada mode ini.</p>
                <a href="/dompet" className={`inline-block px-4 py-2 rounded-xl text-sm font-semibold text-white ${config.accentColor}`}>Buat Dompet Dulu</a>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Tipe Transaksi */}
                <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-xl">
                  {([
                    { id: 'expense' as const, label: 'Keluar', icon: ArrowUpRight },
                    { id: 'income' as const, label: 'Masuk', icon: ArrowDownLeft },
                    { id: 'transfer' as const, label: 'Transfer', icon: ArrowLeftRight },
                  ] as const).map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button key={tab.id} type="button" onClick={() => { setTxType(tab.id); setCategoryId(''); }}
                        className={`flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all ${txType === tab.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                        <Icon className="w-3.5 h-3.5" /> {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Nominal */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Nominal (Rp)</label>
                  <input id="quick-amount" type="number" min="1" inputMode="numeric" placeholder="25000"
                    value={amount} onChange={(e) => setAmount(e.target.value)} className="input-field text-lg font-bold" required />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {PRESET_AMOUNTS.map((val) => (
                      <button key={val} type="button" onClick={() => setAmount(String(val))}
                        className="px-2.5 py-1 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg">
                        {formatRupiah(val)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dompet */}
                <div className={txType === 'transfer' ? 'grid grid-cols-2 gap-2' : ''}>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{txType === 'transfer' ? 'Dari Dompet' : 'Dompet'}</label>
                    <select value={walletId} onChange={(e) => setWalletId(e.target.value)} className="input-field">
                      {wallets.map((w) => <option key={w.id} value={w.id}>{w.name} ({formatRupiah(w.balance)})</option>)}
                    </select>
                  </div>
                  {txType === 'transfer' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Ke Dompet</label>
                      <select value={toWalletId} onChange={(e) => setToWalletId(e.target.value)} className="input-field">
                        {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {/* Kategori */}
                {txType !== 'transfer' && filteredCategories.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Kategori</label>
                    <select value={categoryId || filteredCategories[0]?.id || ''} onChange={(e) => setCategoryId(e.target.value)} className="input-field">
                      {filteredCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                )}

                {/* Tanggal & Catatan */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Tanggal</label>
                    <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="input-field" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Catatan (opsional)</label>
                    <input type="text" placeholder="Makan siang" value={note} onChange={(e) => setNote(e.target.value)} className="input-field" />
                  </div>
                </div>

                {/* Foto Struk */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Foto Struk (opsional)</label>
                  <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-xl text-xs text-gray-500 hover:bg-gray-50 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span className="truncate">{receiptFile ? receiptFile.name : 'Pilih foto struk (JPG/PNG)'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)} />
                  </label>
                </div>

                {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2" role="alert">{error}</p>}

                <button type="submit" disabled={loading}
                  className={`w-full flex items-center justify-center gap-2 py-3 ${config.accentColor} text-white font-semibold rounded-xl disabled:opacity-50`}>
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />} Simpan Transaksi
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
