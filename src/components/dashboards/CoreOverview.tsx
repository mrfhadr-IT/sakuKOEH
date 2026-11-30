'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { AppCategory } from '@/types/database';
import type { Category, IncCategory, Target, Transaction } from '@/hooks/useDompetku';
import { formatRupiah } from '@/lib/finance/format';
import SmartFinancePanel from './SmartFinancePanel';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import {
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Wallet,
  Target as TargetIcon,
  PieChart,
  Pencil,
  Tags,
  X,
  Plus,
} from 'lucide-react';

interface CoreOverviewProps {
  category: AppCategory;
  title: string;
  subtitle: string;
  heroGradient: string;
  accentBg: string;
  cats: Category[];
  incCats: IncCategory[];
  tx: Transaction[];
  targets: Target[];
  todayKey: string;
  alok: number;
  addTransaction: (type: 'in' | 'out', name: string, amount: number, categoryId: string, date: string) => void;
  deleteTransaction: (id: string) => void;
  addCategory?: (type: 'in' | 'out', name: string, icon?: string, budget?: number) => void;
  deleteCategory?: (type: 'in' | 'out', catId: string) => void;
  setCategoryBudget?: (catId: string, budget: number) => void;
  updateAlok?: (alok: number) => void;
  sum: (arr: Transaction[]) => number;
  isIn: (item: Transaction) => boolean;
  hidePageHeader?: boolean;
}

export default function CoreOverview({
  category,
  title,
  subtitle,
  heroGradient,
  accentBg,
  cats,
  incCats,
  tx,
  targets,
  todayKey,
  alok,
  addTransaction,
  deleteTransaction,
  addCategory,
  deleteCategory,
  setCategoryBudget,
  updateAlok,
  sum,
  isIn,
  hidePageHeader = false,
}: CoreOverviewProps) {
  const [txType, setTxType] = useState<'out' | 'in'>('out');
  const [txName, setTxName] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCat, setTxCat] = useState('');

  // Edit saldo awal / alokasi bulanan
  const [editingAlok, setEditingAlok] = useState(false);
  const [alokInput, setAlokInput] = useState(String(alok));

  // Kelola kategori kustom
  const [showCatManager, setShowCatManager] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');

  const incomeMonth = sum(tx.filter(isIn));
  const totalDana = alok + incomeMonth;
  const totalPengeluaran = sum(tx.filter((t) => !isIn(t)));
  const sisaSaldo = totalDana - totalPengeluaran;

  const activeCategories = txType === 'out' ? cats : incCats;
  const selectedCatId =
    txCat && activeCategories.some((c) => c.id === txCat)
      ? txCat
      : activeCategories[0]?.id ?? '';

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!txName.trim() || amount <= 0 || !selectedCatId) return;
    addTransaction(txType, txName.trim(), amount, selectedCatId, todayKey);
    setTxName('');
    setTxAmount('');
  };

  const handleSaveAlok = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateAlok) updateAlok(Number(alokInput) || 0);
    setEditingAlok(false);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !addCategory) return;
    addCategory(txType, newCatName.trim(), newCatIcon.trim() || '🏷️', 0);
    setNewCatName('');
  };

  const recentTx = [...tx].sort((a, b) => b.ts - a.ts).slice(0, 5);
  const totalBudget = cats.reduce((acc, c) => acc + c.b, 0);
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((totalPengeluaran / totalBudget) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Switcher */}
      {!hidePageHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Dashboard Mode {category.toUpperCase()}
            </span>
            <h1 className="text-2xl font-extrabold text-gray-900">{title}</h1>
            <p className="text-sm text-gray-500">{subtitle}</p>
          </div>
          <Link
            href="/pilih-kategori"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Ganti Kategori
          </Link>
        </div>
      )}

      {/* Hero Saldo Card */}
      <div className={`rounded-2xl p-6 text-white shadow-sm ${heroGradient}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium opacity-90">Saldo / Dana Tersedia</span>
          <div className="flex items-center gap-2">
            {updateAlok && (
              <button
                type="button"
                onClick={() => {
                  setAlokInput(String(alok));
                  setEditingAlok((v) => !v);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-lg transition-colors"
              >
                <Pencil className="w-3 h-3" />
                Atur Saldo Awal
              </button>
            )}
            <Wallet className="w-5 h-5 opacity-80" />
          </div>
        </div>

        <p className="text-3xl font-extrabold tracking-tight">{formatRupiah(sisaSaldo)}</p>

        {editingAlok && (
          <form onSubmit={handleSaveAlok} className="mt-3 flex flex-wrap items-center gap-2 bg-white/15 p-2.5 rounded-xl">
            <input
              type="number"
              min="0"
              value={alokInput}
              onChange={(e) => setAlokInput(e.target.value)}
              placeholder="Saldo awal / Uang saku (Rp)"
              className="flex-1 min-w-[140px] px-3 py-1.5 text-sm bg-white text-gray-900 rounded-lg border-0"
            />
            <button type="submit" className="px-3 py-1.5 text-xs font-bold bg-gray-900 text-white rounded-lg">
              Simpan
            </button>
            <button type="button" onClick={() => setEditingAlok(false)} className="px-2 py-1.5 text-xs text-white/90 hover:underline">
              Batal
            </button>
          </form>
        )}

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-white/20 text-sm">
          <div>
            <p className="text-xs opacity-80">Total Pemasukan + Awal</p>
            <p className="font-bold">{formatRupiah(totalDana)}</p>
          </div>
          <div>
            <p className="text-xs opacity-80">Total Pengeluaran</p>
            <p className="font-bold">{formatRupiah(totalPengeluaran)}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs opacity-80">Terpakai dari Budget</p>
            <p className="font-bold">{budgetPct}%</p>
          </div>
        </div>
      </div>

      {/* Fitur Inti: Catat Transaksi Cepat + Ringkasan */}
      <ContextualLiteracyCard
        context="dashboard"
        mode={category}
        income={sum(tx.filter(isIn))}
        expense={totalPengeluaran}
      />

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Form Catat Transaksi Cepat */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-gray-700" />
              Catat Transaksi Cepat
            </h2>
            {addCategory && (
              <button
                type="button"
                onClick={() => setShowCatManager((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg"
              >
                <Tags className="w-3.5 h-3.5" />
                {showCatManager ? 'Tutup' : 'Kelola Kategori'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => { setTxType('out'); setTxCat(''); }}
              className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                txType === 'out' ? 'bg-white text-red-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => { setTxType('in'); setTxCat(''); }}
              className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                txType === 'in' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              Pemasukan
            </button>
          </div>

          {showCatManager && addCategory && deleteCategory && (
            <div className="mb-4 p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
              <p className="text-xs font-bold text-gray-700">
                Kategori {txType === 'out' ? 'Pengeluaran' : 'Pemasukan'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeCategories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1 text-xs bg-white border border-gray-200 px-2 py-1 rounded-lg text-gray-800"
                  >
                    {c.ic} {c.n}
                    {activeCategories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteCategory(txType, c.id)}
                        aria-label={`Hapus kategori ${c.n}`}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddCategory} className="flex gap-1.5">
                <input
                  type="text"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  className="w-11 text-center px-1.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                  maxLength={4}
                />
                <input
                  type="text"
                  placeholder="Nama kategori baru"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                  required
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-gray-900 text-white text-xs font-semibold rounded-lg flex items-center gap-1 flex-shrink-0"
                >
                  <Plus className="w-3 h-3" /> Tambah
                </button>
              </form>
            </div>
          )}

          <form onSubmit={handleQuickAdd} className="space-y-3">
            <input
              type="text"
              placeholder={txType === 'out' ? 'Contoh: Beli bahan / Makan siang' : 'Contoh: Penjualan / Kiriman'}
              value={txName}
              onChange={(e) => setTxName(e.target.value)}
              className="w-full min-w-0 px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <input
              type="number"
              min="1"
              placeholder="Nominal (Rp)"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              className="w-full min-w-0 px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <select
              value={selectedCatId}
              onChange={(e) => setTxCat(e.target.value)}
              className="w-full min-w-0 px-3 py-2.5 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ic} {c.n}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className={`w-full py-2.5 text-sm font-semibold text-white rounded-xl transition-opacity hover:opacity-90 ${accentBg}`}
            >
              Simpan Transaksi
            </button>
          </form>
        </div>

        {/* Transaksi Terbaru + Link Fitur Inti Lain */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-gray-900">Transaksi Terbaru</h2>
              <Link href="/transaksi" className="text-xs font-semibold text-emerald-600 hover:underline">
                Lihat Semua →
              </Link>
            </div>
            {recentTx.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">
                Belum ada transaksi. Tambahkan transaksi pertama Anda di sebelah kiri.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentTx.map((t) => {
                  const incoming = isIn(t);
                  return (
                    <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`p-1.5 rounded-lg ${incoming ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
                          {incoming ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{t.n}</p>
                          <p className="text-xs text-gray-400">{t.d}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${incoming ? 'text-emerald-600' : 'text-gray-900'}`}>
                          {incoming ? '+' : '-'}{formatRupiah(t.a)}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteTransaction(t.id)}
                          aria-label="Hapus transaksi"
                          className="text-gray-300 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Link href="/budget" className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 hover:border-gray-300 transition-colors">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-500">Anggaran Bulanan</span>
                <PieChart className="w-4 h-4 text-gray-400" />
              </div>
              <p className="text-lg font-bold text-gray-900">{formatRupiah(totalBudget)}</p>
              <p className="text-xs text-gray-500 mt-1">Atur batas per kategori →</p>
            </Link>
            <Link href="/target" className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 hover:border-gray-300 transition-colors">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-500">Target Menabung</span>
                <TargetIcon className="w-4 h-4 text-gray-400" />
              </div>
              <p className="text-lg font-bold text-gray-900">{targets.length} Target Aktif</p>
              <p className="text-xs text-gray-500 mt-1">Kelola target tabungan →</p>
            </Link>
          </div>
        </div>
      </div>

      {/* Smart Financial Insight & Adaptive Budgeting (Phase 2 & 7) */}
      {setCategoryBudget && (
        <SmartFinancePanel
          category={category}
          alok={alok}
          cats={cats}
          tx={tx}
          targets={targets}
          onApplyBudgetRecommendation={setCategoryBudget}
          onUpdateAlok={updateAlok}
        />
      )}
    </div>
  );
}
