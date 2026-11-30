'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDompetku } from '@/hooks/useDompetku';
import { hitungHpp, hitungBep, type MaterialInput } from '@/lib/finance/hpp';
import { formatRupiah } from '@/lib/finance/format';
import CoreOverview from './CoreOverview';
import UmkmStitchSuite, { type PosSaleLog, type UmkmMenuItem } from './UmkmStitchSuite';
import UmkmHppStudio from './UmkmHppStudio';
import { Calculator, Package, Receipt, Plus, CheckCircle2, Trash2, Pencil, Download, FileText, BarChart3, Wallet, Wrench, LayoutGrid, Coffee } from 'lucide-react';

interface StockItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  minQty: number;
}

interface DebtItem {
  id: string;
  party: string;
  type: 'piutang' | 'utang';
  amount: number;
  paid: boolean;
  dueDate?: string;
}

const DEFAULT_MENUS: UmkmMenuItem[] = [
  { id: 'menu-1', name: 'Es Kopi Susu Aren', category: 'Minuman', price: 28000, hpp: 12000 },
  { id: 'menu-2', name: 'Croissant Butter', category: 'Bakery', price: 32500, hpp: 15000 },
  { id: 'menu-3', name: 'Matcha Oat Latte', category: 'Minuman', price: 32000, hpp: 14500 },
  { id: 'menu-4', name: 'Manual Brew V60', category: 'Kopi', price: 25000, hpp: 10000 },
];

const DEFAULT_POS_LOGS: PosSaleLog[] = [
  {
    id: 'pos-1',
    invoiceNo: 'INV-20251025-089',
    customer: 'Pelanggan Walk-in',
    itemName: 'Es Kopi Susu Aren',
    qty: 2,
    total: 56000,
    paymentMethod: 'QRIS',
    status: 'Selesai',
    cashier: 'Kasir 1',
    dateKey: '2025-10-25',
    timeLabel: '14:22',
  },
  {
    id: 'pos-2',
    invoiceNo: 'INV-20251025-088',
    customer: 'Kantor Startup Ruang 302',
    itemName: 'Croissant Butter',
    qty: 6,
    total: 195000,
    paymentMethod: 'Transfer',
    status: 'Selesai',
    cashier: 'Kasir 1',
    dateKey: '2025-10-25',
    timeLabel: '13:45',
  },
  {
    id: 'pos-3',
    invoiceNo: 'INV-20251025-087',
    customer: 'Rina Wulandari',
    itemName: 'Matcha Oat Latte',
    qty: 1,
    total: 32000,
    paymentMethod: 'Tunai',
    status: 'Selesai',
    cashier: 'Kasir 2',
    dateKey: '2025-10-25',
    timeLabel: '12:10',
  },
];

const DEFAULT_MATERIALS: MaterialInput[] = [
  { name: 'Biji Kopi (18g)', quantity: 1, unitPrice: 5500 },
  { name: 'Susu UHT (150ml)', quantity: 1, unitPrice: 3500 },
  { name: 'Gula & Sirup', quantity: 1, unitPrice: 2000 },
];

const DEFAULT_STOCK: StockItem[] = [
  { id: '1', name: 'Biji Kopi Arabika', qty: 3, unit: 'kg', minQty: 5 },
  { id: '2', name: 'Susu UHT Full Cream', qty: 18, unit: 'liter', minQty: 10 },
  { id: '3', name: 'Cup & Tutup 16oz', qty: 240, unit: 'pcs', minQty: 100 },
];

const DEFAULT_DEBTS: DebtItem[] = [
  { id: '1', party: 'Kafe Mitra Barat', type: 'piutang', amount: 850000, paid: false },
  { id: '2', party: 'Supplier Kemasan Jaya', type: 'utang', amount: 420000, paid: false },
];

export default function UmkmDashboard() {
  const dompetku = useDompetku('umkm');

  // ── Fitur Khusus 1: Kalkulator HPP & BEP (multi bahan baku, bisa tambah/edit/hapus) ──
  const [materials, setMaterials] = useState<MaterialInput[]>(DEFAULT_MATERIALS);
  const [newMatName, setNewMatName] = useState('');
  const [newMatPrice, setNewMatPrice] = useState('');
  const [productionCost, setProductionCost] = useState(3000);
  const [marginPct, setMarginPct] = useState(35);
  const [fixedCost, setFixedCost] = useState(1500000);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.hpp');
      if (saved) {
        const p = JSON.parse(saved);
        if (Array.isArray(p.materials)) setMaterials(p.materials);
        if (typeof p.productionCost === 'number') setProductionCost(p.productionCost);
        if (typeof p.marginPct === 'number') setMarginPct(p.marginPct);
        if (typeof p.fixedCost === 'number') setFixedCost(p.fixedCost);
      }
    } catch { /* ignore */ }
  }, []);

  const persistHpp = (
    nextMats: MaterialInput[],
    nextProd = productionCost,
    nextMargin = marginPct,
    nextFixed = fixedCost
  ) => {
    localStorage.setItem(
      'sakukita.umkm.hpp',
      JSON.stringify({ materials: nextMats, productionCost: nextProd, marginPct: nextMargin, fixedCost: nextFixed })
    );
  };

  const addMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(newMatPrice);
    if (!newMatName.trim() || price < 0) return;
    const next = [...materials, { name: newMatName.trim(), quantity: 1, unitPrice: price }];
    setMaterials(next);
    persistHpp(next);
    setNewMatName('');
    setNewMatPrice('');
  };

  const updateMaterialPrice = (idx: number, price: number) => {
    const next = materials.map((m, i) => (i === idx ? { ...m, unitPrice: Math.max(0, price) } : m));
    setMaterials(next);
    persistHpp(next);
  };

  const removeMaterial = (idx: number) => {
    const next = materials.filter((_, i) => i !== idx);
    setMaterials(next);
    persistHpp(next);
  };

  const hppResult = hitungHpp(materials, productionCost, marginPct);
  const bepResult = hitungBep(fixedCost, hppResult.hpp, hppResult.suggestedPriceMarkup);

  // ── Fitur Khusus 2: Manajemen Stok Bahan Baku (tambah, +/-, edit, hapus) ──
  const [stocks, setStocks] = useState<StockItem[]>(DEFAULT_STOCK);
  const [newStockName, setNewStockName] = useState('');
  const [newStockQty, setNewStockQty] = useState('');
  const [newStockUnit, setNewStockUnit] = useState('pcs');
  const [newStockMin, setNewStockMin] = useState('5');
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [editStockName, setEditStockName] = useState('');
  const [editStockUnit, setEditStockUnit] = useState('');
  const [editStockMin, setEditStockMin] = useState('5');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.stock');
      if (saved) setStocks(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveStocks = (next: StockItem[]) => {
    setStocks(next);
    localStorage.setItem('sakukita.umkm.stock', JSON.stringify(next));
  };

  const adjustStock = (id: string, delta: number) => {
    saveStocks(stocks.map((s) => (s.id === id ? { ...s, qty: Math.max(0, s.qty + delta) } : s)));
  };

  const addStock = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(newStockQty);
    if (!newStockName.trim() || qty < 0) return;
    saveStocks([
      ...stocks,
      {
        id: Date.now().toString(),
        name: newStockName.trim(),
        qty,
        unit: newStockUnit.trim() || 'pcs',
        minQty: Math.max(0, Number(newStockMin) || 5),
      },
    ]);
    setNewStockName('');
    setNewStockQty('');
  };

  const deleteStock = (id: string) => {
    saveStocks(stocks.filter((s) => s.id !== id));
  };

  const startEditStock = (item: StockItem) => {
    setEditingStockId(item.id);
    setEditStockName(item.name);
    setEditStockUnit(item.unit);
    setEditStockMin(String(item.minQty));
  };

  const saveEditStock = (id: string) => {
    saveStocks(
      stocks.map((s) =>
        s.id === id
          ? {
              ...s,
              name: editStockName.trim() || s.name,
              unit: editStockUnit.trim() || s.unit,
              minQty: Math.max(0, Number(editStockMin) || 0),
            }
          : s
      )
    );
    setEditingStockId(null);
  };

  // ── Fitur Khusus 3: Catatan Utang & Piutang (tambah, lunas, hapus) ──
  const [debts, setDebts] = useState<DebtItem[]>(DEFAULT_DEBTS);
  const [debtParty, setDebtParty] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtType, setDebtType] = useState<'piutang' | 'utang'>('piutang');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.debts');
      if (saved) setDebts(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveDebts = (next: DebtItem[]) => {
    setDebts(next);
    localStorage.setItem('sakukita.umkm.debts', JSON.stringify(next));
  };

  const addDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(debtAmount);
    if (!debtParty.trim() || amt <= 0) return;
    saveDebts([...debts, { id: Date.now().toString(), party: debtParty.trim(), type: debtType, amount: amt, paid: false }]);
    setDebtParty('');
    setDebtAmount('');
  };

  const toggleDebtPaid = (id: string) => {
    saveDebts(debts.map((d) => (d.id === id ? { ...d, paid: !d.paid } : d)));
  };

  const deleteDebt = (id: string) => {
    saveDebts(debts.filter((d) => d.id !== id));
  };

  // ── Fitur Khusus 4: POS Log Penjualan Kasir (tersinkron dengan transaksi utama UMKM) ──
  const [posLogs, setPosLogs] = useState<PosSaleLog[]>(DEFAULT_POS_LOGS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.pos');
      if (saved) {
        setPosLogs(JSON.parse(saved));
      } else {
        localStorage.setItem('sakukita.umkm.pos', JSON.stringify(DEFAULT_POS_LOGS));
      }
    } catch { /* ignore */ }
  }, []);

  // Sinkronkan transaksi POS awal ke dompetku.tx agar langsung muncul di menu Transaksi (/transaksi)
  useEffect(() => {
    if (posLogs.length === 0 || dompetku.incCats.length === 0) return;
    try {
      const syncedFlag = localStorage.getItem('sakukita.umkm.pos_tx_synced');
      if (syncedFlag) return;
      const existingNotes = new Set(dompetku.tx.map((t) => t.n));
      let added = false;
      for (const p of posLogs) {
        const note = `POS ${p.invoiceNo}: ${p.itemName} (${p.qty}x)`;
        if (!existingNotes.has(note)) {
          dompetku.addTransaction(
            'in',
            note,
            p.total,
            dompetku.incCats[0]?.id || 'penjualan',
            p.dateKey || dompetku.todayKey
          );
          added = true;
        }
      }
      if (added || posLogs.length > 0) {
        localStorage.setItem('sakukita.umkm.pos_tx_synced', '1');
      }
    } catch { /* ignore */ }
  }, [posLogs, dompetku.incCats.length]);

  const savePosLogs = (next: PosSaleLog[]) => {
    setPosLogs(next);
    localStorage.setItem('sakukita.umkm.pos', JSON.stringify(next));
  };

  const handleAddPosSale = (sale: Omit<PosSaleLog, 'id' | 'invoiceNo' | 'dateKey' | 'timeLabel'>) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const seq = String(posLogs.length + 1).padStart(3, '0');
    const newEntry: PosSaleLog = {
      ...sale,
      id: `pos-${Date.now()}`,
      invoiceNo: `INV-${dompetku.todayKey.replace(/-/g, '')}-${seq}`,
      dateKey: dompetku.todayKey,
      timeLabel: `${hh}:${mm}`,
    };
    savePosLogs([newEntry, ...posLogs]);
    dompetku.addTransaction(
      'in',
      `POS ${newEntry.invoiceNo}: ${sale.itemName} (${sale.qty}x)`,
      sale.total,
      dompetku.incCats[0]?.id || 'penjualan',
      dompetku.todayKey
    );
  };

  const handlePaySupplierDebt = (debtId: string) => {
    const target = debts.find((d) => d.id === debtId);
    if (!target || target.paid) return;
    saveDebts(debts.map((d) => (d.id === debtId ? { ...d, paid: true } : d)));
    dompetku.addTransaction(
      'out',
      `Bayar tagihan supplier: ${target.party}`,
      target.amount,
      dompetku.cats[0]?.id || 'operasional',
      dompetku.todayKey
    );
  };

  const handleAddSupplierInvoice = (party: string, amount: number, dueDate: string) => {
    saveDebts([
      { id: Date.now().toString(), party, type: 'utang', amount, paid: false, dueDate },
      ...debts,
    ]);
  };

  // ── Fitur Khusus 5: Daftar Menu / Produk Usaha (tambah & hapus) ──
  const [menus, setMenus] = useState<UmkmMenuItem[]>(DEFAULT_MENUS);
  const [newMenuName, setNewMenuName] = useState('');
  const [newMenuCategory, setNewMenuCategory] = useState('Minuman');
  const [newMenuPrice, setNewMenuPrice] = useState('');
  const [newMenuHpp, setNewMenuHpp] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.umkm.menus');
      if (saved) {
        setMenus(JSON.parse(saved));
      } else {
        localStorage.setItem('sakukita.umkm.menus', JSON.stringify(DEFAULT_MENUS));
      }
    } catch { /* ignore */ }
  }, []);

  const saveMenus = (next: UmkmMenuItem[]) => {
    setMenus(next);
    localStorage.setItem('sakukita.umkm.menus', JSON.stringify(next));
  };

  const addMenu = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(newMenuPrice);
    if (!newMenuName.trim() || price <= 0) return;
    const hpp = Number(newMenuHpp);
    saveMenus([
      {
        id: `menu-${Date.now()}`,
        name: newMenuName.trim(),
        category: newMenuCategory.trim() || 'Umum',
        price,
        hpp: hpp > 0 ? hpp : undefined,
      },
      ...menus,
    ]);
    setNewMenuName('');
    setNewMenuPrice('');
    setNewMenuHpp('');
  };

  const deleteMenu = (id: string) => {
    saveMenus(menus.filter((m) => m.id !== id));
  };

  const handleUpdateMenuPricing = (menuId: string, newPrice: number, newHpp: number) => {
    saveMenus(
      menus.map((m) =>
        m.id === menuId ? { ...m, price: Math.max(0, newPrice), hpp: Math.max(0, newHpp) } : m
      )
    );
  };

  type UmkmSection = 'ringkasan' | 'keuangan' | 'kalkulator' | 'operasional' | 'semua';
  const [activeSection, setActiveSection] = useState<UmkmSection>('ringkasan');
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  // Sinkronkan ?tab= dari sidebar khusus UMKM
  useEffect(() => {
    const syncFromUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab') as UmkmSection | null;
        if (tab && ['ringkasan', 'keuangan', 'kalkulator', 'operasional', 'semua'].includes(tab)) {
          setActiveSection(tab);
        }
        if (window.location.hash) {
          const id = window.location.hash.slice(1);
          setTimeout(() => {
            document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      } catch { /* ignore */ }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('umkm-tab-change', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('umkm-tab-change', syncFromUrl);
    };
  }, []);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Header Terpadu UMKM */}
      <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              PROFIL UMKM • sakuKOEH Bisnis
            </span>
            <Link
              href="/pilih-kategori"
              className="text-[11px] font-semibold text-gray-500 hover:text-emerald-700 underline"
            >
              Ganti Mode
            </Link>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1.5">
            Selamat datang, Pemilik Usaha
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Pantau omzet kasir, laba rugi, arus kas, HPP, dan stok bahan baku dalam satu ruang kerja terstruktur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/laporan"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Laporan
          </Link>
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'ringkasan' && activeSection !== 'semua') {
                setActiveSection('ringkasan');
              }
              setInvoiceModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
          >
            <FileText className="w-3.5 h-3.5" /> Buat Invoice Supplier
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'ringkasan' && activeSection !== 'semua') {
                setActiveSection('ringkasan');
              }
              setPosModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Tambah Penjualan / Kasir
          </button>
        </div>
      </div>

      {/* Navigasi Tab Terstruktur */}
      <div className="bg-white rounded-2xl border border-gray-200 p-1.5 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        <button
          type="button"
          onClick={() => setActiveSection('ringkasan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'ringkasan'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" /> Ringkasan Bisnis
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('kalkulator')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'kalkulator'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" /> Kalkulator HPP
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('keuangan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'keuangan'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" /> Kas &amp; Anggaran
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('operasional')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'operasional'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" /> Menu, Stok &amp; Utang
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('semua')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all col-span-2 sm:col-span-1 ${
            activeSection === 'semua'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" /> Semua
        </button>
      </div>

      {(activeSection === 'ringkasan' || activeSection === 'semua') && (
        <UmkmStitchSuite
          tx={dompetku.tx}
          todayKey={dompetku.todayKey}
          stocks={stocks}
          debts={debts}
          posLogs={posLogs}
          menus={menus}
          hppPerUnit={hppResult.hpp}
          suggestedPrice={hppResult.suggestedPriceMarkup}
          onAddPosSale={handleAddPosSale}
          onRestockItem={adjustStock}
          onPaySupplierDebt={handlePaySupplierDebt}
          onAddSupplierInvoice={handleAddSupplierInvoice}
          onOpenStockManager={() => setActiveSection('operasional')}
          onOpenMenuManager={() => setActiveSection('operasional')}
          hideHeader
          externalPosModalOpen={posModalOpen}
          onExternalPosModalClose={() => setPosModalOpen(false)}
          externalInvoiceModalOpen={invoiceModalOpen}
          onExternalInvoiceModalClose={() => setInvoiceModalOpen(false)}
        />
      )}

      {(activeSection === 'kalkulator' || activeSection === 'semua') && (
        <UmkmHppStudio
          menus={menus}
          onUpdateMenuPricing={handleUpdateMenuPricing}
        />
      )}

      {(activeSection === 'keuangan' || activeSection === 'semua') && (
        <CoreOverview
          category="umkm"
          title="Dashboard UMKM & Usaha"
          subtitle="Kelola kas usaha, kategori transaksi, stok bahan baku, dan perhitungan HPP."
          heroGradient="bg-gradient-to-r from-emerald-600 to-teal-700"
          accentBg="bg-emerald-600"
          cats={dompetku.cats}
          incCats={dompetku.incCats}
          tx={dompetku.tx}
          targets={dompetku.targets}
          todayKey={dompetku.todayKey}
          alok={dompetku.S.alok}
          addTransaction={dompetku.addTransaction}
          deleteTransaction={dompetku.deleteTransaction}
          addCategory={dompetku.addCategory}
          deleteCategory={dompetku.deleteCategory}
          setCategoryBudget={dompetku.setCategoryBudget}
          updateAlok={dompetku.updateAlok}
          sum={dompetku.sum}
          isIn={dompetku.isIn}
          hidePageHeader
        />
      )}

      {(activeSection === 'operasional' || activeSection === 'semua') && (
        <div>
          <h2 className="text-base font-extrabold text-gray-900 mb-3">Operasional Usaha: Daftar Menu, HPP, Stok &amp; Utang Piutang</h2>
          <div className="grid lg:grid-cols-2 gap-6">
          {/* 0. Daftar Menu / Produk Usaha */}
          <div id="umkm-menu" className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <Coffee className="w-5 h-5" />
                <h3>Daftar Menu / Produk</h3>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                {menus.length} Menu
              </span>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {menus.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-6 bg-gray-50 rounded-xl">
                  Belum ada menu. Tambahkan menu usaha Anda di bawah ini.
                </p>
              ) : (
                menus.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{m.name}</p>
                      <p className="text-xs text-gray-500">
                        <span className="font-medium text-emerald-700">{m.category}</span> • Jual{' '}
                        <strong className="text-gray-800">{formatRupiah(m.price)}</strong>
                        {m.hpp ? ` • HPP ${formatRupiah(m.hpp)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMenu(m.id)}
                      aria-label={`Hapus menu ${m.name}`}
                      className="p-1.5 text-gray-400 hover:text-red-600 flex-shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={addMenu} className="space-y-2 pt-2 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nama menu baru"
                  value={newMenuName}
                  onChange={(e) => setNewMenuName(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
                <input
                  type="text"
                  placeholder="Kategori (mis. Minuman)"
                  value={newMenuCategory}
                  onChange={(e) => setNewMenuCategory(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min="1"
                  placeholder="Harga Jual (Rp)"
                  value={newMenuPrice}
                  onChange={(e) => setNewMenuPrice(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
                <input
                  type="number"
                  min="0"
                  placeholder="HPP (Opsional)"
                  value={newMenuHpp}
                  onChange={(e) => setNewMenuHpp(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl px-3 py-2"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Menu
                </button>
              </div>
            </form>
          </div>
          {/* 1. Kalkulator HPP & BEP */}
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <Calculator className="w-5 h-5" />
              <h3>Kalkulator HPP & BEP</h3>
            </div>

            {/* Daftar Bahan Baku HPP */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-600">Komponen Bahan Baku / Unit</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {materials.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 bg-gray-50 p-1.5 rounded-lg">
                    <span className="text-xs text-gray-800 flex-1 truncate">{m.name}</span>
                    <input
                      type="number"
                      min="0"
                      value={m.unitPrice}
                      onChange={(e) => updateMaterialPrice(idx, Number(e.target.value))}
                      className="w-24 px-2 py-1 text-xs bg-white text-gray-900 border border-gray-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => removeMaterial(idx)}
                      aria-label="Hapus bahan"
                      className="text-gray-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addMaterial} className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Tambah bahan..."
                  value={newMatName}
                  onChange={(e) => setNewMatName(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                  required
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Harga"
                  value={newMatPrice}
                  onChange={(e) => setNewMatPrice(e.target.value)}
                  className="w-20 min-w-0 px-2 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                  required
                />
                <button type="submit" className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            <div className="space-y-2.5 text-sm pt-2 border-t border-gray-100">
              <div>
                <label className="block text-xs font-medium text-gray-600">Biaya Produksi & Kemasan (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={productionCost}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setProductionCost(v);
                    persistHpp(materials, v, marginPct, fixedCost);
                  }}
                  className="w-full min-w-0 mt-1 px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-gray-600">Target Margin (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="95"
                    value={marginPct}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMarginPct(v);
                      persistHpp(materials, productionCost, v, fixedCost);
                    }}
                    className="w-full min-w-0 mt-1 px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-gray-600">Biaya Tetap / Bln</label>
                  <input
                    type="number"
                    min="0"
                    value={fixedCost}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setFixedCost(v);
                      persistHpp(materials, productionCost, marginPct, v);
                    }}
                    className="w-full min-w-0 mt-1 px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="bg-emerald-50 rounded-xl p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">HPP per Unit</span>
                <span className="font-bold text-gray-900">{formatRupiah(hppResult.hpp)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Saran Harga Jual</span>
                <span className="font-bold text-emerald-700">{formatRupiah(hppResult.suggestedPriceMarkup)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Titik Impas (BEP)</span>
                <span className="font-bold text-gray-900">
                  {Number.isFinite(bepResult.bepUnit) ? `${bepResult.bepUnit} unit/bln` : '-'}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Manajemen Stok Bahan Baku */}
          <div id="umkm-stok" className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <Package className="w-5 h-5" />
              <h3>Stok Bahan Baku</h3>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {stocks.map((s) => {
                const low = s.qty <= s.minQty;
                const isEditing = editingStockId === s.id;
                return (
                  <div key={s.id} className="p-2.5 rounded-xl bg-gray-50 space-y-2">
                    {isEditing ? (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={editStockName}
                          onChange={(e) => setEditStockName(e.target.value)}
                          className="w-full px-2 py-1 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editStockUnit}
                            onChange={(e) => setEditStockUnit(e.target.value)}
                            placeholder="Satuan"
                            className="w-20 px-2 py-1 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                          />
                          <input
                            type="number"
                            value={editStockMin}
                            onChange={(e) => setEditStockMin(e.target.value)}
                            placeholder="Min"
                            className="w-16 px-2 py-1 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => saveEditStock(s.id)}
                            className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{s.name}</p>
                          <p className={`text-xs ${low ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                            {s.qty} {s.unit} {low ? `• Menipis (min ${s.minQty})` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button type="button" onClick={() => adjustStock(s.id, -1)}
                            className="w-7 h-7 rounded-lg bg-white border border-gray-300 text-sm font-bold text-gray-800 hover:bg-gray-100">-</button>
                          <button type="button" onClick={() => adjustStock(s.id, 1)}
                            className="w-7 h-7 rounded-lg bg-white border border-gray-300 text-sm font-bold text-gray-800 hover:bg-gray-100">+</button>
                          <button type="button" onClick={() => startEditStock(s)} aria-label="Edit bahan"
                            className="p-1.5 text-gray-400 hover:text-emerald-600">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => deleteStock(s.id)} aria-label="Hapus bahan"
                            className="p-1.5 text-gray-400 hover:text-red-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <form onSubmit={addStock} className="space-y-2 pt-2 border-t border-gray-100">
              <input type="text" placeholder="Nama bahan baku baru" value={newStockName} onChange={(e) => setNewStockName(e.target.value)}
                className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
              <div className="grid grid-cols-4 gap-1.5">
                <input type="number" min="0" placeholder="Qty" value={newStockQty} onChange={(e) => setNewStockQty(e.target.value)}
                  className="w-full min-w-0 px-2 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
                <input type="text" placeholder="Satuan" value={newStockUnit} onChange={(e) => setNewStockUnit(e.target.value)}
                  className="w-full min-w-0 px-2 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" />
                <input type="number" min="0" placeholder="Min" value={newStockMin} onChange={(e) => setNewStockMin(e.target.value)}
                  className="w-full min-w-0 px-2 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" title="Batas stok menipis" />
                <button type="submit" className="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl px-2 py-2">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* 3. Catatan Utang & Piutang */}
          <div id="umkm-utang" className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <Receipt className="w-5 h-5" />
              <h3>Utang & Piutang Usaha</h3>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {debts.map((d) => (
                <div key={d.id} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 gap-2">
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold truncate ${d.paid ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {d.party}
                    </p>
                    <p className="text-xs text-gray-500">
                      <span className={d.type === 'piutang' ? 'text-emerald-600 font-medium' : 'text-amber-600 font-medium'}>
                        {d.type === 'piutang' ? 'Piutang' : 'Utang'}
                      </span>{' '}
                      • {formatRupiah(d.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleDebtPaid(d.id)}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                        d.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {d.paid ? 'Lunas' : 'Tandai'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDebt(d.id)}
                      aria-label="Hapus catatan"
                      className="p-1.5 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={addDebt} className="space-y-2 pt-2 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-2">
                <select value={debtType} onChange={(e) => setDebtType(e.target.value as 'piutang' | 'utang')}
                  className="w-full min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl">
                  <option value="piutang">Piutang (Tagihan)</option>
                  <option value="utang">Utang (Bayar)</option>
                </select>
                <input type="number" min="1" placeholder="Nominal (Rp)" value={debtAmount} onChange={(e) => setDebtAmount(e.target.value)}
                  className="w-full min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
              </div>
              <div className="flex gap-2">
                <input type="text" placeholder="Nama pelanggan / supplier" value={debtParty} onChange={(e) => setDebtParty(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
                <button type="submit" className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex-shrink-0">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
