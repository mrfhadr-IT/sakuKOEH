'use client';

import React, { useMemo, useState } from 'react';
import { useDompetku } from '@/hooks/useDompetku';
import { formatRupiah } from '@/lib/finance/format';
import { getCategoryConfig } from '@/lib/constants/categories';
import { getJakartaDateParts } from '@/lib/finance/engine';
import { analyzeCategoryBudgets } from '@/lib/finance/smart-category';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { MotionCard, MotionStaggerGroup, MotionStaggerItem } from '@/components/ui/MotionPrimitives';
import { PieChart, Plus, Pencil, Trash2, Check, X, AlertTriangle, ArrowRightLeft } from 'lucide-react';

export default function Budget() {
  const {
    category,
    S,
    cats,
    tx,
    setCategoryBudget,
    addCategory,
    deleteCategory,
    updateCategory,
    sum,
    isIn,
  } = useDompetku();

  const catConfig = getCategoryConfig(category);
  const jakarta = getJakartaDateParts();

  // Form tambah kategori budget baru
  const [newIcon, setNewIcon] = useState('🏷️');
  const [newName, setNewName] = useState('');
  const [newBudget, setNewBudget] = useState('');

  // Edit inline kategori
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editIcon, setEditIcon] = useState('');
  const [editName, setEditName] = useState('');
  const [editSub, setEditSub] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null);

  const totalSpent = sum(tx.filter((t) => !isIn(t)));
  const totalBudget = cats.reduce((s, c) => s + c.b, 0);
  const remainingBudget = totalBudget - totalSpent;
  const totalPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const { analyses, suggestions } = useMemo(
    () => analyzeCategoryBudgets(cats, tx, jakarta.monthKey, jakarta.day, jakarta.daysInMonth),
    [cats, tx, jakarta.monthKey, jakarta.day, jakarta.daysInMonth]
  );

  const handleApplyTransfer = (fromCatId: string, toCatId: string, amount: number, fromName: string, toName: string) => {
    const fromCat = cats.find((c) => c.id === fromCatId);
    const toCat = cats.find((c) => c.id === toCatId);
    if (!fromCat || !toCat) return;
    setCategoryBudget(fromCatId, Math.max(0, fromCat.b - amount));
    setCategoryBudget(toCatId, toCat.b + amount);
    setTransferSuccess(`Berhasil memindahkan ${formatRupiah(amount)} dari "${fromName}" ke "${toName}".`);
    setTimeout(() => setTransferSuccess(null), 3500);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCategory('out', newName.trim(), newIcon.trim() || '🏷️', Math.max(0, Number(newBudget) || 0));
    setNewName('');
    setNewBudget('');
  };

  const handleQuickAdjust = (catId: string, currentBudget: number, delta: number) => {
    setCategoryBudget(catId, Math.max(0, currentBudget + delta));
  };

  const startEdit = (cat: (typeof cats)[number]) => {
    setEditingId(cat.id);
    setEditIcon(cat.ic);
    setEditName(cat.n);
    setEditSub(cat.s);
    setEditBudget(String(cat.b));
  };

  const saveEdit = (catId: string) => {
    updateCategory(catId, {
      ic: editIcon.trim() || '🏷️',
      n: editName.trim() || 'Kategori',
      s: editSub.trim() || 'Anggaran bulanan',
      b: Math.max(0, Number(editBudget) || 0),
    });
    setEditingId(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <MotionCard hoverLift={false} className="rounded-3xl p-5">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          Anggaran Mode {catConfig.label}
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2 mt-1">
          <PieChart className="w-6 h-6 text-indigo-600" />
          Kelola Budget
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Tambah, ubah, atau kurangi batas anggaran per kategori beserta analisis kecepatan pemakaian.
        </p>
      </MotionCard>

      {/* Ringkasan Total Budget */}
      <ContextualLiteracyCard
        context="budget"
        mode={category}
        overspentCount={analyses.filter((a) => a.pct > 100).length}
      />

      <MotionStaggerGroup className="grid sm:grid-cols-3 gap-4">
        <MotionStaggerItem>
          <MotionCard className="p-5 h-full">
            <p className="text-xs font-semibold text-slate-500">Total Anggaran</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{formatRupiah(totalBudget)}</p>
            <p className="text-xs text-slate-400 mt-1">{cats.length} kategori aktif</p>
          </MotionCard>
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MotionCard className="p-5 h-full">
            <p className="text-xs font-semibold text-slate-500">Total Terpakai</p>
            <p className="text-2xl font-extrabold text-red-600 mt-1 tabular-nums">{formatRupiah(totalSpent)}</p>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">{totalPct}% dari total anggaran</p>
          </MotionCard>
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MotionCard className="p-5 h-full">
            <p className="text-xs font-semibold text-slate-500">Sisa Anggaran</p>
            <p className={`text-2xl font-extrabold mt-1 tabular-nums ${remainingBudget >= 0 ? 'text-[#10B981]' : 'text-red-600'}`}>
              {formatRupiah(remainingBudget)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {remainingBudget >= 0 ? 'Masih dalam batas aman' : 'Melebihi total anggaran!'}
            </p>
          </MotionCard>
        </MotionStaggerItem>
      </MotionStaggerGroup>

      {/* Rekomendasi Pemindahan Alokasi Kategori (Phase 4) */}
      {transferSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-xs font-semibold">
          {transferSuccess}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-amber-900 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-amber-700" />
            Rekomendasi Penyesuaian Alokasi Kategori
          </h2>
          {suggestions.map((sug) => (
            <div key={sug.id} className="bg-white rounded-xl p-3 border border-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-gray-700">
                <p className="font-bold text-gray-900">
                  Pindahkan {formatRupiah(sug.amount)} dari &ldquo;{sug.fromCatName}&rdquo; → &ldquo;{sug.toCatName}&rdquo;
                </p>
                <p className="text-gray-500 mt-0.5">{sug.reason}</p>
              </div>
              <button
                type="button"
                onClick={() => handleApplyTransfer(sug.fromCatId, sug.toCatId, sug.amount, sug.fromCatName, sug.toCatName)}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl flex-shrink-0"
              >
                Terapkan Pemindahan
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Form Tambah Kategori Budget Baru */}
      <form
        onSubmit={handleAddCategory}
        className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-3"
      >
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-emerald-600" />
          Tambah Kategori Anggaran Baru
        </h2>
        <div className="grid sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={4}
            placeholder="Ikon"
            className="sm:col-span-1 text-center px-2 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama kategori (mis. Kesehatan / Perawatan)"
            className="sm:col-span-5 min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
            required
          />
          <input
            type="number"
            min="0"
            step="10000"
            value={newBudget}
            onChange={(e) => setNewBudget(e.target.value)}
            placeholder="Batas bulanan (Rp)"
            className="sm:col-span-4 min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
            required
          />
          <button
            type="submit"
            className="sm:col-span-2 py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> Tambah
          </button>
        </div>
      </form>

      {/* Daftar Kategori Budget */}
      <div className="grid gap-4">
        {cats.map((c) => {
          const analysis = analyses.find((a) => a.id === c.id);
          const spent = analysis?.spent ?? tx.filter((t) => !isIn(t) && t.c === c.id).reduce((s, t) => s + t.a, 0);
          const pct = c.b > 0 ? Math.round((spent / c.b) * 100) : 0;
          const isOver = c.b > 0 && spent > c.b;
          const isWarn = !isOver && c.b > 0 && pct >= S.warn;
          const isEditing = editingId === c.id;

          return (
            <div key={c.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
              {isEditing ? (
                <div className="grid sm:grid-cols-12 gap-2.5 items-center">
                  <input
                    type="text"
                    value={editIcon}
                    onChange={(e) => setEditIcon(e.target.value)}
                    maxLength={4}
                    className="sm:col-span-1 text-center px-2 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama kategori"
                    className="sm:col-span-3 min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                  <input
                    type="text"
                    value={editSub}
                    onChange={(e) => setEditSub(e.target.value)}
                    placeholder="Keterangan"
                    className="sm:col-span-3 min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={editBudget}
                    onChange={(e) => setEditBudget(e.target.value)}
                    placeholder="Budget (Rp)"
                    className="sm:col-span-3 min-w-0 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                  <div className="sm:col-span-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => saveEdit(c.id)}
                      className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Check className="w-4 h-4" /> Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-2 bg-gray-100 text-gray-700 rounded-xl"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-xl">
                        {c.ic}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-gray-900">{c.n}</h3>
                          {(isOver || isWarn || analysis?.burnRateStatus === 'terlalu-cepat') && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                isOver ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {isOver
                                ? 'Melebihi Batas'
                                : analysis?.burnRateStatus === 'terlalu-cepat'
                                  ? 'Pemakaian Terlalu Cepat'
                                  : `Hampir Penuh (${pct}%)`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          {c.s} • Terpakai {formatRupiah(spent)} dari {formatRupiah(c.b)}
                          {analysis ? ` • ${analysis.note}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Kontrol Ubah / Tambah / Kurangi / Hapus */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAdjust(c.id, c.b, -50000)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                      >
                        -50rb
                      </button>
                      <input
                        type="number"
                        min="0"
                        step="10000"
                        value={c.b}
                        onChange={(e) => setCategoryBudget(c.id, Math.max(0, Number(e.target.value) || 0))}
                        className="w-32 px-2.5 py-1.5 text-xs font-semibold bg-white text-gray-900 border border-gray-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickAdjust(c.id, c.b, 50000)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg"
                      >
                        +50rb
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        aria-label={`Edit ${c.n}`}
                        className="p-2 text-gray-500 hover:text-emerald-600 rounded-lg hover:bg-gray-100"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {cats.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteCategory('out', c.id)}
                          aria-label={`Hapus ${c.n}`}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver ? 'bg-red-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-gray-700 w-10 text-right">{pct}%</span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
