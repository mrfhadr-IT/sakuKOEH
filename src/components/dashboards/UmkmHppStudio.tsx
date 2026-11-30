'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { formatRupiah } from '@/lib/finance/format';
import { hitungBep } from '@/lib/finance/hpp';
import type { UmkmMenuItem } from './UmkmStitchSuite';
import {
  Calculator,
  CheckCircle2,
  Lightbulb,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';

interface BomRow {
  id: string;
  name: string;
  qtyLabel: string;
  cost: number;
}

interface UmkmHppStudioProps {
  menus: UmkmMenuItem[];
  onUpdateMenuPricing: (menuId: string, newPrice: number, newHpp: number) => void;
}

const DEFAULT_DIRECT_MATERIALS: BomRow[] = [
  { id: 'dm-1', name: 'Biji Kopi Arabika Gayo (18g)', qtyLabel: '18 gram', cost: 4320 },
  { id: 'dm-2', name: 'Susu Fresh Milk Pasteurisasi', qtyLabel: '125 ml', cost: 4125 },
  { id: 'dm-3', name: 'Sirup Gula Aren Organik', qtyLabel: '20 ml', cost: 1420 },
  { id: 'dm-4', name: 'Es Batu Kristal Higienis', qtyLabel: '120 gram', cost: 400 },
];

const DEFAULT_PACKAGING: BomRow[] = [
  { id: 'pk-1', name: 'Cup Plastik 16oz + Logo', qtyLabel: '1 pcs', cost: 850 },
  { id: 'pk-2', name: 'Lid Sealer / Tutup Cup', qtyLabel: '1 pcs', cost: 350 },
  { id: 'pk-3', name: 'Sedotan & Paper Bag', qtyLabel: '1 set', cost: 450 },
];

export default function UmkmHppStudio({ menus, onUpdateMenuPricing }: UmkmHppStudioProps) {
  const [selectedMenuId, setSelectedMenuId] = useState<string>(menus[0]?.id || '');
  const selectedMenu = useMemo(
    () => menus.find((m) => m.id === selectedMenuId) || menus[0] || null,
    [menus, selectedMenuId]
  );

  // A. Bahan Baku Utama
  const [directMaterials, setDirectMaterials] = useState<BomRow[]>(DEFAULT_DIRECT_MATERIALS);
  const [newDmName, setNewDmName] = useState('');
  const [newDmQty, setNewDmQty] = useState('1 porsi');
  const [newDmCost, setNewDmCost] = useState('');

  // B. Biaya Kemasan
  const [packaging, setPackaging] = useState<BomRow[]>(DEFAULT_PACKAGING);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgCost, setNewPkgCost] = useState('');

  // C. Overhead & Tenaga Kerja per Unit
  const [laborPerUnit, setLaborPerUnit] = useState(1200);
  const [utilityPerUnit, setUtilityPerUnit] = useState(450);
  const [depreciationPerUnit, setDepreciationPerUnit] = useState(350);

  // Simulasi Target Margin & BEP
  const [targetMarginPct, setTargetMarginPct] = useState(40);
  const [fixedCostMonthly, setFixedCostMonthly] = useState(4500000);
  const [estDailyQty, setEstDailyQty] = useState(45);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Filter tabel bawah
  const [tableSearch, setTableSearch] = useState('');
  const [tableCategory, setTableCategory] = useState('Semua');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.hpp_studio');
      if (saved) {
        const p = JSON.parse(saved);
        if (Array.isArray(p.directMaterials)) setDirectMaterials(p.directMaterials);
        if (Array.isArray(p.packaging)) setPackaging(p.packaging);
        if (typeof p.laborPerUnit === 'number') setLaborPerUnit(p.laborPerUnit);
        if (typeof p.utilityPerUnit === 'number') setUtilityPerUnit(p.utilityPerUnit);
        if (typeof p.depreciationPerUnit === 'number') setDepreciationPerUnit(p.depreciationPerUnit);
        if (typeof p.targetMarginPct === 'number') setTargetMarginPct(p.targetMarginPct);
        if (typeof p.fixedCostMonthly === 'number') setFixedCostMonthly(p.fixedCostMonthly);
      }
    } catch { /* ignore */ }
  }, []);

  const persistStudio = (patch: Record<string, unknown>) => {
    try {
      const cur = {
        directMaterials,
        packaging,
        laborPerUnit,
        utilityPerUnit,
        depreciationPerUnit,
        targetMarginPct,
        fixedCostMonthly,
        ...patch,
      };
      localStorage.setItem('sakukita.umkm.hpp_studio', JSON.stringify(cur));
    } catch { /* ignore */ }
  };

  const totalDirect = useMemo(() => directMaterials.reduce((s, r) => s + r.cost, 0), [directMaterials]);
  const totalPackaging = useMemo(() => packaging.reduce((s, r) => s + r.cost, 0), [packaging]);
  const totalOverhead = laborPerUnit + utilityPerUnit + depreciationPerUnit;
  const totalHpp = totalDirect + totalPackaging + totalOverhead;

  const currentSellingPrice = selectedMenu?.price || Math.round(totalHpp * 1.45);
  const currentProfitPerUnit = currentSellingPrice - totalHpp;
  const currentMarginPct =
    currentSellingPrice > 0 ? Math.round((currentProfitPerUnit / currentSellingPrice) * 1000) / 10 : 0;

  const recommendedPrice = useMemo(() => {
    if (totalHpp <= 0) return 0;
    const raw = totalHpp / Math.max(0.1, 1 - targetMarginPct / 100);
    return Math.ceil(raw / 500) * 500;
  }, [totalHpp, targetMarginPct]);
  const recommendedProfitPerUnit = recommendedPrice - totalHpp;

  const bepResult = hitungBep(fixedCostMonthly, totalHpp, currentSellingPrice);
  const bepPerDay = Number.isFinite(bepResult.bepUnit) ? Math.ceil(bepResult.bepUnit / 30) : 0;

  const directSharePct = totalHpp > 0 ? Math.round((totalDirect / totalHpp) * 1000) / 10 : 0;
  const pkgSharePct = totalHpp > 0 ? Math.round((totalPackaging / totalHpp) * 1000) / 10 : 0;
  const ovhSharePct = totalHpp > 0 ? Math.max(0, Math.round((100 - directSharePct - pkgSharePct) * 10) / 10) : 0;

  // KPI Rata-rata dari seluruh menu
  const avgMarginAllMenus = useMemo(() => {
    const valid = menus.filter((m) => m.price > 0 && (m.hpp ?? 0) > 0);
    if (valid.length === 0) return currentMarginPct;
    const sumPct = valid.reduce((acc, m) => acc + ((m.price - (m.hpp || 0)) / m.price) * 100, 0);
    return Math.round((sumPct / valid.length) * 10) / 10;
  }, [menus, currentMarginPct]);

  const potentialMonthlyProfit = Math.max(0, currentProfitPerUnit) * estDailyQty * 30;

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(menus.map((m) => m.category)))],
    [menus]
  );

  const filteredMenus = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    return menus.filter((m) => {
      if (tableCategory !== 'Semua' && m.category !== tableCategory) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
    });
  }, [menus, tableSearch, tableCategory]);

  const addDirectMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(newDmCost);
    if (!newDmName.trim() || cost < 0) return;
    const next = [...directMaterials, { id: `dm-${Date.now()}`, name: newDmName.trim(), qtyLabel: newDmQty.trim() || '1 unit', cost }];
    setDirectMaterials(next);
    persistStudio({ directMaterials: next });
    setNewDmName('');
    setNewDmCost('');
  };

  const removeDirectMaterial = (id: string) => {
    const next = directMaterials.filter((r) => r.id !== id);
    setDirectMaterials(next);
    persistStudio({ directMaterials: next });
  };

  const addPackaging = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(newPkgCost);
    if (!newPkgName.trim() || cost < 0) return;
    const next = [...packaging, { id: `pk-${Date.now()}`, name: newPkgName.trim(), qtyLabel: '1 pcs', cost }];
    setPackaging(next);
    persistStudio({ packaging: next });
    setNewPkgName('');
    setNewPkgCost('');
  };

  const removePackaging = (id: string) => {
    const next = packaging.filter((r) => r.id !== id);
    setPackaging(next);
    persistStudio({ packaging: next });
  };

  const handleApplyToMenu = (useRecommended: boolean) => {
    if (!selectedMenu) return;
    const priceToSave = useRecommended ? recommendedPrice : selectedMenu.price;
    onUpdateMenuPricing(selectedMenu.id, priceToSave, totalHpp);
    setSavedNotice(
      `HPP ${formatRupiah(totalHpp)} & harga ${formatRupiah(priceToSave)} diterapkan ke "${selectedMenu.name}".`
    );
    setTimeout(() => setSavedNotice(null), 4000);
  };

  return (
    <div className="space-y-5">
      {/* 4 KPI Ringkas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase">Rata-Rata Margin Laba</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{avgMarginAllMenus}%</p>
          <p className={`text-[11px] font-semibold mt-1 ${avgMarginAllMenus >= 35 ? 'text-emerald-700' : 'text-amber-700'}`}>
            {avgMarginAllMenus >= 35 ? 'Sangat Aman (Target >35%)' : 'Perlu Optimasi Harga'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase">Total Formula Menu</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{menus.length} Produk</p>
          <p className="text-[11px] text-gray-500 mt-1">Terhubung dengan Daftar Menu &amp; POS</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase">Potensi Laba / Bulan</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{formatRupiah(potentialMonthlyProfit)}</p>
          <p className="text-[11px] text-gray-500 mt-1">Asumsi penjualan {estDailyQty} unit/hari</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold text-gray-500 uppercase">BEP Rata-Rata Harian</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{bepPerDay} Unit / Hari</p>
          <p className="text-[11px] text-gray-500 mt-1">
            {Number.isFinite(bepResult.bepUnit) ? `${bepResult.bepUnit} unit/bln impas` : 'Sesuaikan harga jual'}
          </p>
        </div>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Grid Utama: Kiri (BOM A+B+C) | Kanan (Simulasi Margin + BEP + Advisor) */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {/* Header Produk Aktif */}
          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Produk Disimulasikan
                </span>
                <h3 className="text-lg font-extrabold text-gray-900 mt-1">
                  {selectedMenu?.name || 'Produk Kustom'}
                </h3>
              </div>
              <select
                value={selectedMenu?.id || ''}
                onChange={(e) => setSelectedMenuId(e.target.value)}
                className="px-3 py-2 text-xs font-bold bg-gray-50 text-gray-900 border border-gray-300 rounded-xl"
              >
                {menus.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({formatRupiah(m.price)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-gray-100">
              <div>
                <p className="text-[11px] text-gray-500">Harga Jual Kasir</p>
                <p className="text-base font-extrabold text-gray-900">{formatRupiah(currentSellingPrice)}</p>
              </div>
              <div>
                <p className="text-[11px] text-gray-500">Total HPP / Unit</p>
                <p className="text-base font-extrabold text-emerald-700">{formatRupiah(totalHpp)}</p>
              </div>
              <div>
                <p className="text-[11px] text-gray-500">Laba Kotor / Unit</p>
                <p className={`text-base font-extrabold ${currentProfitPerUnit >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
                  {formatRupiah(currentProfitPerUnit)} ({currentMarginPct}%)
                </p>
              </div>
            </div>
          </div>

          {/* A. Bahan Baku Utama */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-gray-900 uppercase">
                  A. Bahan Baku Utama (Direct Material / BOM)
                </h4>
                <p className="text-[11px] text-gray-500">Komponen bahan utama per 1 porsi/unit</p>
              </div>
              <span className="text-sm font-extrabold text-emerald-700">
                {formatRupiah(totalDirect)} ({directSharePct}%)
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {directMaterials.map((row) => (
                <div key={row.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900 truncate">{row.name}</p>
                    <p className="text-[11px] text-gray-500">{row.qtyLabel}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={row.cost}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        const next = directMaterials.map((r) => (r.id === row.id ? { ...r, cost: val } : r));
                        setDirectMaterials(next);
                        persistStudio({ directMaterials: next });
                      }}
                      className="w-24 px-2 py-1 text-right bg-gray-50 border border-gray-300 rounded-lg font-bold text-gray-900"
                    />
                    <button
                      type="button"
                      onClick={() => removeDirectMaterial(row.id)}
                      className="p-1 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={addDirectMaterial} className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 text-xs">
              <input
                type="text"
                placeholder="Tambah bahan baku..."
                value={newDmName}
                onChange={(e) => setNewDmName(e.target.value)}
                className="flex-1 min-w-[140px] px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <input
                type="text"
                placeholder="Takaran"
                value={newDmQty}
                onChange={(e) => setNewDmQty(e.target.value)}
                className="w-24 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
              <input
                type="number"
                min="0"
                placeholder="Biaya (Rp)"
                value={newDmCost}
                onChange={(e) => setNewDmCost(e.target.value)}
                className="w-28 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <button type="submit" className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Bahan
              </button>
            </form>
          </div>

          {/* B. Kemasan & C. Operasional */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-gray-900 uppercase">
                B. Biaya Kemasan &amp; Packaging
              </h4>
              <span className="text-sm font-extrabold text-indigo-700">
                {formatRupiah(totalPackaging)} ({pkgSharePct}%)
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {packaging.map((row) => (
                <div key={row.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-gray-900 truncate flex-1">{row.name}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={row.cost}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        const next = packaging.map((r) => (r.id === row.id ? { ...r, cost: val } : r));
                        setPackaging(next);
                        persistStudio({ packaging: next });
                      }}
                      className="w-24 px-2 py-1 text-right bg-gray-50 border border-gray-300 rounded-lg font-bold text-gray-900"
                    />
                    <button type="button" onClick={() => removePackaging(row.id)} className="p-1 text-gray-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={addPackaging} className="flex gap-2 text-xs">
              <input
                type="text"
                placeholder="Tambah item kemasan..."
                value={newPkgName}
                onChange={(e) => setNewPkgName(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <input
                type="number"
                min="0"
                placeholder="Biaya (Rp)"
                value={newPkgCost}
                onChange={(e) => setNewPkgCost(e.target.value)}
                className="w-28 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <button type="submit" className="px-3 py-1.5 bg-gray-900 text-white font-bold rounded-xl">
                + Kemasan
              </button>
            </form>

            <div className="pt-3 border-t border-gray-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-gray-900 uppercase">
                  C. Alokasi Tenaga Kerja &amp; Overhead / Unit
                </h4>
                <span className="text-sm font-extrabold text-amber-700">
                  {formatRupiah(totalOverhead)} ({ovhSharePct}%)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Tenaga Kerja</label>
                  <input
                    type="number"
                    min="0"
                    value={laborPerUnit}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      setLaborPerUnit(v);
                      persistStudio({ laborPerUnit: v });
                    }}
                    className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Listrik / Gas</label>
                  <input
                    type="number"
                    min="0"
                    value={utilityPerUnit}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      setUtilityPerUnit(v);
                      persistStudio({ utilityPerUnit: v });
                    }}
                    className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Penyusutan Alat</label>
                  <input
                    type="number"
                    min="0"
                    value={depreciationPerUnit}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      setDepreciationPerUnit(v);
                      persistStudio({ depreciationPerUnit: v });
                    }}
                    className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-emerald-900">TOTAL HPP AKHIR PRODUK (A + B + C)</p>
                <p className="text-[11px] text-emerald-700">Siap diterapkan ke katalog menu &amp; POS</p>
              </div>
              <p className="text-xl font-extrabold text-emerald-800">{formatRupiah(totalHpp)}</p>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Simulasi Margin, BEP & Advisor */}
        <div className="lg:col-span-5 space-y-5">
          {/* Simulasi Target Margin Laba */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-gray-900 font-extrabold text-sm">
                <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                <h3>Simulasi Target Margin Laba</h3>
              </div>
              <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                {targetMarginPct}%
              </span>
            </div>

            <div>
              <input
                type="range"
                min="15"
                max="75"
                step="1"
                value={targetMarginPct}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTargetMarginPct(v);
                  persistStudio({ targetMarginPct: v });
                }}
                className="w-full accent-emerald-700"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                <span>15% (Minimum)</span>
                <span>40% (Ideal)</span>
                <span>75% (Premium)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                <p className="text-[10px] font-bold text-gray-500 uppercase">Harga Jual Saat Ini</p>
                <p className="text-lg font-extrabold text-gray-900 mt-0.5">{formatRupiah(currentSellingPrice)}</p>
                <p className="text-[11px] text-gray-600 mt-0.5">Laba: {formatRupiah(currentProfitPerUnit)}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[10px] font-bold text-emerald-700 uppercase">Rekomendasi Harga</p>
                <p className="text-lg font-extrabold text-emerald-800 mt-0.5">{formatRupiah(recommendedPrice)}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Laba: {formatRupiah(recommendedProfitPerUnit)}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-gray-600">Distribusi Komponen HPP</p>
              <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden flex">
                <div className="bg-emerald-600 h-full" style={{ width: `${directSharePct}%` }} />
                <div className="bg-indigo-500 h-full" style={{ width: `${pkgSharePct}%` }} />
                <div className="bg-amber-400 h-full" style={{ width: `${ovhSharePct}%` }} />
              </div>
              <div className="flex flex-wrap gap-3 text-[10px] text-gray-600">
                <span>🟢 Bahan ({directSharePct}%)</span>
                <span>🟣 Kemasan ({pkgSharePct}%)</span>
                <span>🟡 Overhead ({ovhSharePct}%)</span>
              </div>
            </div>

            {selectedMenu && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleApplyToMenu(false)}
                  className="py-2 px-3 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800"
                >
                  Simpan HPP Saja
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyToMenu(true)}
                  className="py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white"
                >
                  Terapkan Harga Rekomendasi
                </button>
              </div>
            )}
          </div>

          {/* Simulasi Titik Impas (BEP) */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
                <Calculator className="w-4 h-4 text-emerald-700" />
                <h3>Simulasi Titik Impas (BEP)</h3>
              </div>
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${estDailyQty >= bepPerDay ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {estDailyQty >= bepPerDay ? 'Melampaui BEP' : 'Di Bawah BEP'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">Biaya Tetap / Bulan (Rp)</label>
                <input
                  type="number"
                  min="0"
                  step="100000"
                  value={fixedCostMonthly}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    setFixedCostMonthly(v);
                    persistStudio({ fixedCostMonthly: v });
                  }}
                  className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1">Est. Penjualan / Hari</label>
                <input
                  type="number"
                  min="1"
                  value={estDailyQty}
                  onChange={(e) => setEstDailyQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-bold"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-gray-100">
              <div className="flex justify-between">
                <span className="text-gray-600">Margin Kontribusi / Unit</span>
                <span className="font-bold text-gray-900">{formatRupiah(currentProfitPerUnit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">BEP Kuantitas / Bulan</span>
                <span className="font-bold text-gray-900">
                  {Number.isFinite(bepResult.bepUnit) ? `${bepResult.bepUnit} unit` : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">BEP Kuantitas / Hari (30 hari)</span>
                <span className="font-extrabold text-emerald-700">{bepPerDay} unit / hari</span>
              </div>
            </div>
          </div>

          {/* Advisor Efisiensi sakuKOEH */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
              <Lightbulb className="w-4 h-4 text-emerald-700" />
              <span>sakuKOEH Advisor UMKM • Rekomendasi Efisiensi</span>
            </div>
            <p className="text-emerald-900 leading-relaxed">
              {directSharePct >= 65
                ? `Komponen bahan baku mendominasi ${directSharePct}% dari HPP. Pembelian grosir bahan utama dapat menurunkan HPP ±8% (hemat ±${formatRupiah(Math.round(totalDirect * 0.08 * estDailyQty * 30))}/bulan).`
                : `Struktur HPP Anda seimbang (bahan ${directSharePct}%, kemasan ${pkgSharePct}%). Pertahankan margin di atas 35% agar arus kas usaha tetap sehat.`}
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Formula HPP Produk Lainnya */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Daftar Formula HPP Produk Usaha</h3>
            <p className="text-xs text-gray-500">Perbandingan HPP dasar, harga jual kasir, dan margin tiap produk</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Cari menu..."
                className="pl-8 pr-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setTableCategory(c)}
                  className={`px-2.5 py-1.5 rounded-xl font-bold ${
                    tableCategory === c ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase">
                <th className="py-2.5 pr-3">Nama Produk</th>
                <th className="py-2.5 pr-3">HPP Dasar</th>
                <th className="py-2.5 pr-3">Harga Jual</th>
                <th className="py-2.5 pr-3">Margin (%)</th>
                <th className="py-2.5 pr-3">Status Margin</th>
                <th className="py-2.5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredMenus.map((m) => {
                const hppVal = m.hpp ?? Math.round(m.price * 0.5);
                const mPct = m.price > 0 ? Math.round(((m.price - hppVal) / m.price) * 1000) / 10 : 0;
                const status =
                  mPct >= 50
                    ? { label: 'Sangat Menguntungkan', cls: 'bg-emerald-100 text-emerald-800' }
                    : mPct >= 30
                      ? { label: 'Sehat', cls: 'bg-emerald-50 text-emerald-700' }
                      : { label: 'Margin Tipis', cls: 'bg-amber-100 text-amber-800' };
                return (
                  <tr key={m.id} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-3">
                      <p className="font-bold text-gray-900">{m.name}</p>
                      <p className="text-[11px] text-gray-500">{m.category}</p>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-gray-700">{formatRupiah(hppVal)}</td>
                    <td className="py-2.5 pr-3 font-extrabold text-gray-900">{formatRupiah(m.price)}</td>
                    <td className="py-2.5 pr-3 font-bold text-emerald-700">{mPct}%</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${status.cls}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMenuId(m.id)}
                        className="text-emerald-700 font-bold hover:underline"
                      >
                        Simulasikan
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
