'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useDompetku } from '@/hooks/useDompetku';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { formatRupiah } from '@/lib/finance/format';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { MotionButton, MotionCard, MotionStaggerGroup, MotionStaggerItem } from '@/components/ui/MotionPrimitives';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  ScanLine,
  Search,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import ReceiptScanner, { type ScannedTransaction } from '@/components/receipt/ReceiptScanner';

/**
 * Komponen Transaksi – tersinkron dengan mode dashboard aktif (UMKM, Pelajar, Keluarga),
 * termasuk transaksi kasir POS dari Dashboard UMKM.
 */
export default function Transactions() {
  const [activeMode, setActiveMode] = useState<AppCategory>('pelajar');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      if (saved === 'umkm' || saved === 'pelajar' || saved === 'keluarga') {
        setActiveMode(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleModeSwitch = (mode: AppCategory) => {
    setActiveMode(mode);
    setFilterCat('');
    setShowAdd(null);
    try {
      localStorage.setItem('sakukita.active_category', mode);
    } catch {
      // ignore
    }
  };

  const { tx, cats, incCats, addTransaction, deleteTransaction, isIn, sum, todayKey } =
    useDompetku(activeMode);

  const [filterText, setFilterText] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'in' | 'out'>('all');
  const [showAdd, setShowAdd] = useState<'in' | 'out' | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newDate, setNewDate] = useState(todayKey);

  useEffect(() => {
    setNewDate(todayKey);
  }, [todayKey]);

  const catConfig = getCategoryConfig(activeMode);

  const allCats = useMemo(() => {
    return [{ id: '', n: 'Semua kategori', ic: '' }, ...cats, ...incCats];
  }, [cats, incCats]);

  const filtered = useMemo(() => {
    const txt = filterText.toLowerCase().trim();
    return [...tx]
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .filter((t) => {
        if (filterType === 'in' && !isIn(t)) return false;
        if (filterType === 'out' && isIn(t)) return false;
        const matchesText = !txt || t.n.toLowerCase().includes(txt);
        const matchesCat = !filterCat || t.c === filterCat;
        return matchesText && matchesCat;
      });
  }, [tx, filterText, filterCat, filterType, isIn]);

  const totalOut = sum(filtered.filter((t) => !isIn(t)));
  const totalIn = sum(filtered.filter(isIn));
  const netFlow = totalIn - totalOut;

  const openForm = (type: 'in' | 'out') => {
    setShowAdd(type);
    const defaultCat = type === 'out' ? cats[0]?.id ?? 'makan' : incCats[0]?.id ?? 'kiriman';
    setNewCat(defaultCat);
    setNewDate(todayKey);
  };

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newAmount);
    if (!showAdd || !newName.trim() || amt <= 0) return;
    addTransaction(showAdd, newName.trim(), amt, newCat, newDate || todayKey);

    // Jika mode UMKM dan transaksi pemasukan penjualan, ikut sinkronkan ke POS Log
    if (activeMode === 'umkm' && showAdd === 'in') {
      try {
        const rawPos = localStorage.getItem('sakukita.umkm.pos');
        const list = rawPos ? JSON.parse(rawPos) : [];
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const seq = String(list.length + 1).padStart(3, '0');
        const invoiceNo = `INV-${(newDate || todayKey).replace(/-/g, '')}-${seq}`;
        list.unshift({
          id: `pos-${Date.now()}`,
          invoiceNo,
          customer: 'Input Transaksi',
          itemName: newName.trim(),
          qty: 1,
          total: amt,
          paymentMethod: 'Tunai',
          status: 'Selesai',
          cashier: 'Admin',
          dateKey: newDate || todayKey,
          timeLabel: `${hh}:${mm}`,
        });
        localStorage.setItem('sakukita.umkm.pos', JSON.stringify(list));
      } catch {
        // ignore
      }
    }

    setNewName('');
    setNewAmount('');
    setShowAdd(null);
  };

  const handleDeleteTx = (id: string, note: string) => {
    deleteTransaction(id);
    if (activeMode === 'umkm' && note.startsWith('POS INV-')) {
      try {
        const inv = note.split(':')[0].replace('POS ', '').trim();
        const rawPos = localStorage.getItem('sakukita.umkm.pos');
        if (rawPos) {
          const list = JSON.parse(rawPos);
          const next = Array.isArray(list)
            ? list.filter((p: { invoiceNo?: string }) => p.invoiceNo !== inv)
            : [];
          localStorage.setItem('sakukita.umkm.pos', JSON.stringify(next));
        }
      } catch {
        // ignore
      }
    }
  };

  const handleScannerConfirm = (data: ScannedTransaction) => {
    const defaultCat = cats[0]?.id ?? 'makan';
    addTransaction('out', data.note, data.amount, defaultCat, data.transaction_date, data.receipt_url);
    setShowScanner(false);
  };

  return (
    <section className="max-w-6xl mx-auto space-y-5">
      {/* Header & Mode Switcher */}
      <MotionCard hoverLift={false} className="rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
            Mode Aktif: {catConfig.label}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5">
            Daftar Transaksi {catConfig.label}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tersinkronisasi langsung dengan Dashboard {catConfig.label}
            {activeMode === 'umkm' ? ' termasuk log kasir (POS).' : '.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold">
            {(['umkm', 'pelajar', 'keluarga'] as const).map((m) => (
              <MotionButton
                key={m}
                type="button"
                onClick={() => handleModeSwitch(m)}
                className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                  activeMode === m
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'umkm' ? 'UMKM' : m === 'pelajar' ? 'Pelajar' : 'Rumah Tangga'}
              </MotionButton>
            ))}
          </div>
          <Link
            href={catConfig.dashboardRoute}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            Buka Dashboard {catConfig.label}
          </Link>
        </div>
      </MotionCard>

      {/* Ringkasan */}
      <ContextualLiteracyCard
        context="transaksi"
        mode={activeMode}
        income={totalIn}
        expense={totalOut}
      />

      <MotionStaggerGroup className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MotionStaggerItem>
          <MotionCard className="p-4 h-full">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Total Pemasukan</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-[#10B981] inline-flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-[#10B981] mt-1 tabular-nums">{formatRupiah(totalIn)}</p>
          </MotionCard>
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MotionCard className="p-4 h-full">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Total Pengeluaran</span>
              <span className="w-7 h-7 rounded-lg bg-red-50 text-red-600 inline-flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-red-600 mt-1 tabular-nums">{formatRupiah(totalOut)}</p>
          </MotionCard>
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MotionCard className="p-4 h-full">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Arus Kas Bersih</span>
              <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 inline-flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <p className={`text-xl font-extrabold mt-1 tabular-nums ${netFlow >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
              {formatRupiah(netFlow)}
            </p>
          </MotionCard>
        </MotionStaggerItem>
      </MotionStaggerGroup>

      {/* Filter & Tombol Tambah */}
      <MotionCard hoverLift={false} className="rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5 text-xs">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari keterangan atau no. faktur..."
              className="w-full pl-9 pr-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>

          <select
            className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as 'all' | 'in' | 'out')}
          >
            <option value="all">Semua Tipe</option>
            <option value="in">Pemasukan</option>
            <option value="out">Pengeluaran</option>
          </select>

          <select
            className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
          >
            {allCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ic ? `${c.ic} ` : ''}{c.n}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            <MotionButton
              type="button"
              onClick={() => setShowScanner(true)}
              className="min-h-[40px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 font-bold"
            >
              <ScanLine className="w-3.5 h-3.5" /> Scan Struk
            </MotionButton>
            <MotionButton
              type="button"
              onClick={() => openForm('out')}
              className="min-h-[40px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Pengeluaran
            </MotionButton>
            <MotionButton
              type="button"
              onClick={() => openForm('in')}
              className="min-h-[40px] inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white font-bold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Pemasukan
            </MotionButton>
          </div>
        </div>

        {showAdd && (
          <form onSubmit={handleSaveNew} className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap gap-2 items-center text-xs">
            <span className={`font-bold px-2.5 py-1 rounded-lg ${showAdd === 'out' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
              {showAdd === 'out' ? 'Pengeluaran Baru' : 'Pemasukan Baru'}
            </span>
            <input
              type="text"
              placeholder="Keterangan"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 min-w-[160px] px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              required
            />
            <input
              type="number"
              min="1"
              placeholder="Nominal (Rp)"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className="w-36 px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
              required
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="w-40 px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
            >
              {(showAdd === 'out' ? cats : incCats).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ic} {c.n}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
            />
            <button type="submit" className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl">
              Simpan
            </button>
            <button type="button" onClick={() => setShowAdd(null)} className="px-3 py-2 text-slate-600 hover:text-slate-900 font-semibold">
              Batal
            </button>
          </form>
        )}
      </MotionCard>

      {/* Daftar Transaksi */}
      <MotionCard hoverLift={false} className="rounded-3xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada transaksi untuk mode <strong>{catConfig.label}</strong> dengan filter ini.
          </div>
        ) : (
          filtered.map((t) => {
            const income = isIn(t);
            const cat = income
              ? incCats.find((c) => c.id === t.c)
              : cats.find((c) => c.id === t.c);
            const isPos = t.n.startsWith('POS INV-');
            return (
              <div key={t.id} className="p-3.5 sm:px-5 flex items-center justify-between gap-3 hover:bg-[#F8F9FC] transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg flex-shrink-0">
                    {cat?.ic || (income ? '💰' : '💸')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 truncate">{t.n}</p>
                      {isPos && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">
                          <Store className="w-3 h-3" /> POS Kasir
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {cat?.n || t.c} • {t.d}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className={`text-sm font-extrabold tabular-nums ${income ? 'text-[#10B981]' : 'text-red-600'}`}>
                    {income ? '+' : '-'} {formatRupiah(t.a)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteTx(t.id, t.n)}
                    aria-label="Hapus transaksi"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </MotionCard>

      {/* ── Receipt Scanner Modal ── */}
      {showScanner && (
        <ReceiptScanner
          activeMode={activeMode}
          onConfirm={handleScannerConfirm}
          onClose={() => setShowScanner(false)}
        />
      )}
    </section>
  );
}
