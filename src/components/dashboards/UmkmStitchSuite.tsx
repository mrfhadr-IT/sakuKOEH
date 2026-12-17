'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Transaction } from '@/hooks/useDompetku';
import { formatRupiah } from '@/lib/finance/format';
import {
  MotionCard,
  MotionChartBar,
  MotionStaggerGroup,
  MotionStaggerItem,
} from '@/components/ui/MotionPrimitives';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Package,
  Plus,
  Search,
  ShoppingBag,
  TrendingUp,
  X,
} from 'lucide-react';

export interface UmkmStockItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  minQty: number;
  unitCost?: number;
}

export interface UmkmDebtItem {
  id: string;
  party: string;
  type: 'piutang' | 'utang';
  amount: number;
  paid: boolean;
  dueDate?: string;
}

export interface PosSaleLog {
  id: string;
  invoiceNo: string;
  customer: string;
  itemName: string;
  qty: number;
  total: number;
  paymentMethod: 'QRIS' | 'Tunai' | 'Transfer' | 'Debit';
  status: 'Selesai' | 'Pending';
  cashier: string;
  dateKey: string;
  timeLabel: string;
}

export interface UmkmMenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  hpp?: number;
}

interface UmkmStitchSuiteProps {
  tx: Transaction[];
  todayKey: string;
  stocks: UmkmStockItem[];
  debts: UmkmDebtItem[];
  posLogs: PosSaleLog[];
  menus?: UmkmMenuItem[];
  hppPerUnit: number;
  suggestedPrice: number;
  onAddPosSale: (sale: Omit<PosSaleLog, 'id' | 'invoiceNo' | 'dateKey' | 'timeLabel'>) => void;
  onRestockItem: (stockId: string, addQty: number) => void;
  onPaySupplierDebt: (debtId: string) => void;
  onAddSupplierInvoice: (party: string, amount: number, dueDate: string) => void;
  onOpenStockManager?: () => void;
  onOpenMenuManager?: () => void;
  hideHeader?: boolean;
  externalPosModalOpen?: boolean;
  onExternalPosModalClose?: () => void;
  externalInvoiceModalOpen?: boolean;
  onExternalInvoiceModalClose?: () => void;
}

export default function UmkmStitchSuite({
  tx,
  todayKey,
  stocks,
  debts,
  posLogs,
  menus = [],
  hppPerUnit,
  suggestedPrice,
  onAddPosSale,
  onRestockItem,
  onPaySupplierDebt,
  onAddSupplierInvoice,
  onOpenStockManager,
  onOpenMenuManager,
  hideHeader = false,
  externalPosModalOpen,
  onExternalPosModalClose,
  externalInvoiceModalOpen,
  onExternalInvoiceModalClose,
}: UmkmStitchSuiteProps) {
  const [chartPeriod, setChartPeriod] = useState<'Harian' | 'Mingguan' | 'Bulanan'>('Harian');
  const [dailyTarget, setDailyTarget] = useState(900000);
  const [posSearch, setPosSearch] = useState('');
  const [posMethodFilter, setPosMethodFilter] = useState<string>('ALL');
  const [posPage, setPosPage] = useState(1);

  // Modal Tambah Penjualan / Kasir
  const [internalPosModal, setInternalPosModal] = useState(false);
  const showPosModal = externalPosModalOpen ?? internalPosModal;
  const setShowPosModal = (v: boolean) => {
    setInternalPosModal(v);
    if (!v) onExternalPosModalClose?.();
  };
  const [posCustomer, setPosCustomer] = useState('Pelanggan Walk-in');
  const [posItemName, setPosItemName] = useState('Es Kopi Susu Aren');
  const [posQty, setPosQty] = useState('1');
  const [posPrice, setPosPrice] = useState(String(suggestedPrice || 22000));
  const [posMethod, setPosMethod] = useState<PosSaleLog['paymentMethod']>('QRIS');
  const [posCashier, setPosCashier] = useState('Kasir 1');

  // Modal Buat Invoice Supplier
  const [internalInvoiceModal, setInternalInvoiceModal] = useState(false);
  const showInvoiceModal = externalInvoiceModalOpen ?? internalInvoiceModal;
  const setShowInvoiceModal = (v: boolean) => {
    setInternalInvoiceModal(v);
    if (!v) onExternalInvoiceModalClose?.();
  };
  const [invSupplier, setInvSupplier] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invDueDate, setInvDueDate] = useState(todayKey);

  // ── Perhitungan Keuangan Aktual UMKM ──
  const totalIncomeTx = useMemo(
    () => tx.filter((t) => t.type === 'in').reduce((acc, t) => acc + t.a, 0),
    [tx]
  );
  const totalPosSales = useMemo(() => posLogs.reduce((acc, p) => acc + p.total, 0), [posLogs]);
  const omzetTotal = totalIncomeTx > 0 ? totalIncomeTx : totalPosSales;

  const bebanUsaha = useMemo(
    () => tx.filter((t) => t.type === 'out').reduce((acc, t) => acc + t.a, 0),
    [tx]
  );

  // Rasio HPP berdasarkan kalkulator HPP aktual (atau default 55% jika belum ada harga jual)
  const hppRatio =
    suggestedPrice > 0 && hppPerUnit > 0
      ? Math.min(0.85, Math.max(0.2, hppPerUnit / suggestedPrice))
      : 0.55;
  const estimatedHpp = Math.round(omzetTotal * hppRatio);
  const labaKotor = Math.max(0, omzetTotal - estimatedHpp);
  const labaBersih = labaKotor - bebanUsaha;

  const grossMarginPct = omzetTotal > 0 ? Math.round((labaKotor / omzetTotal) * 1000) / 10 : 0;
  const netMarginPct = omzetTotal > 0 ? Math.round((labaBersih / omzetTotal) * 1000) / 10 : 0;
  const hppPct = omzetTotal > 0 ? Math.round((estimatedHpp / omzetTotal) * 1000) / 10 : 0;
  const bebanPct = omzetTotal > 0 ? Math.round((bebanUsaha / omzetTotal) * 1000) / 10 : 0;

  // ── Alert Inventaris & Supplier ──
  const lowStocks = useMemo(() => stocks.filter((s) => s.qty <= s.minQty), [stocks]);
  const unpaidSupplierDebts = useMemo(
    () => debts.filter((d) => d.type === 'utang' && !d.paid),
    [debts]
  );

  // ── Data Grafik Kinerja Penjualan ──
  const chartBars = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const t of tx) {
      if (t.type === 'in') {
        byDate.set(t.d, (byDate.get(t.d) || 0) + t.a);
      }
    }
    if (byDate.size === 0) {
      for (const p of posLogs) {
        byDate.set(p.dateKey, (byDate.get(p.dateKey) || 0) + p.total);
      }
    }

    const entries = Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const slice = entries.slice(chartPeriod === 'Harian' ? -7 : chartPeriod === 'Mingguan' ? -4 : -6);
    if (slice.length === 0) {
      return [{ label: 'Hari Ini', value: 0 }];
    }
    return slice.map(([dateKey, value]) => ({
      label: dateKey === todayKey ? 'Hari Ini' : dateKey.slice(5),
      value,
    }));
  }, [tx, posLogs, chartPeriod, todayKey]);

  const maxChartVal = Math.max(dailyTarget, ...chartBars.map((b) => b.value), 1);

  // ── Menu / Produk Terlaris dari POS Log ──
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const p of posLogs) {
      const cur = map.get(p.itemName) || { name: p.itemName, qty: 0, revenue: 0 };
      cur.qty += p.qty;
      cur.revenue += p.total;
      map.set(p.itemName, cur);
    }
    const list = Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
    const totalRev = list.reduce((acc, i) => acc + i.revenue, 0) || 1;
    return list.slice(0, 4).map((it) => ({
      ...it,
      sharePct: Math.round((it.revenue / totalRev) * 1000) / 10,
    }));
  }, [posLogs]);

  const totalQtySold = useMemo(() => posLogs.reduce((acc, p) => acc + p.qty, 0), [posLogs]);
  const avgBasket = posLogs.length > 0 ? Math.round(totalPosSales / posLogs.length) : 0;
  const monthlyTarget = dailyTarget * 30;
  const omzetProgressPct = monthlyTarget > 0 ? Math.min(100, Math.round((omzetTotal / monthlyTarget) * 1000) / 10) : 0;

  // ── Filter & Paginasi POS Log ──
  const filteredPos = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return posLogs.filter((p) => {
      if (posMethodFilter !== 'ALL' && p.paymentMethod !== posMethodFilter) return false;
      if (!q) return true;
      return (
        p.invoiceNo.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q) ||
        p.itemName.toLowerCase().includes(q)
      );
    });
  }, [posLogs, posSearch, posMethodFilter]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredPos.length / pageSize));
  const pagedPos = filteredPos.slice((posPage - 1) * pageSize, posPage * pageSize);

  const handleSubmitPos = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(posQty) || 1);
    const unitPrice = Math.max(0, Number(posPrice) || 0);
    if (!posItemName.trim() || unitPrice <= 0) return;
    onAddPosSale({
      customer: posCustomer.trim() || 'Pelanggan Walk-in',
      itemName: posItemName.trim(),
      qty,
      total: qty * unitPrice,
      paymentMethod: posMethod,
      status: 'Selesai',
      cashier: posCashier.trim() || 'Kasir 1',
    });
    setShowPosModal(false);
    setPosPage(1);
  };

  const handleSubmitInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(invAmount);
    if (!invSupplier.trim() || amt <= 0) return;
    onAddSupplierInvoice(invSupplier.trim(), amt, invDueDate || todayKey);
    setInvSupplier('');
    setInvAmount('');
    setShowInvoiceModal(false);
  };

  const totalAssetValue = useMemo(
    () => stocks.reduce((acc, s) => acc + s.qty * (s.unitCost ?? 25000), 0),
    [stocks]
  );

  return (
    <div className="space-y-5">
      {/* 1. Header & Quick Actions (Stitch UMKM) */}
      {!hideHeader && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              PROFIL UMKM • sakuKOEH Bisnis
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1.5">
              Selamat datang, Pemilik Usaha
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Ringkasan omzet kasir, struktur laba rugi, stok bahan baku, dan jadwal supplier secara real-time.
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
              onClick={() => setShowInvoiceModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
            >
              <FileText className="w-3.5 h-3.5" /> Buat Invoice Supplier
            </button>
            <button
              type="button"
              onClick={() => setShowPosModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Tambah Penjualan / Kasir
            </button>
          </div>
        </div>
      )}

      {/* 2. Alert Banners (Peringatan Inventaris & Jadwal Pembayaran Supplier) */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-amber-900 uppercase tracking-wide">
                  Peringatan Inventaris
                </p>
                <span className="text-[11px] font-bold text-amber-800">
                  {lowStocks.length} Bahan Menipis
                </span>
              </div>
              {lowStocks.length > 0 ? (
                <p className="text-xs text-amber-900 mt-1">
                  <strong>{lowStocks[0].name}</strong> tersisa{' '}
                  <strong>
                    {lowStocks[0].qty} {lowStocks[0].unit}
                  </strong>{' '}
                  (batas aman {lowStocks[0].minQty} {lowStocks[0].unit}).
                </p>
              ) : (
                <p className="text-xs text-emerald-800 mt-1">
                  Semua stok bahan baku masih di atas batas aman.
                </p>
              )}
            </div>
          </div>
          {lowStocks.length > 0 && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => onRestockItem(lowStocks[0].id, 5)}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:underline"
              >
                Restok Cepat (+5 {lowStocks[0].unit}) <ArrowRight className="w-3.5 h-3.5" />
              </button>
              {onOpenStockManager ? (
                <button
                  type="button"
                  onClick={onOpenStockManager}
                  className="text-[11px] text-amber-700 hover:underline font-semibold"
                >
                  Kelola Stok
                </button>
              ) : (
                <a href="#umkm-stok" className="text-[11px] text-amber-700 hover:underline">
                  Kelola Stok
                </a>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-emerald-900 uppercase tracking-wide">
                  Jadwal Pembayaran Supplier
                </p>
                <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  {unpaidSupplierDebts.length} Tagihan Aktif
                </span>
              </div>
              {unpaidSupplierDebts.length > 0 ? (
                <p className="text-xs text-emerald-900 mt-1">
                  Tagihan <strong>{unpaidSupplierDebts[0].party}</strong> senilai{' '}
                  <strong>{formatRupiah(unpaidSupplierDebts[0].amount)}</strong>
                  {unpaidSupplierDebts[0].dueDate ? ` (jatuh tempo ${unpaidSupplierDebts[0].dueDate})` : ''}.
                </p>
              ) : (
                <p className="text-xs text-emerald-800 mt-1">
                  Tidak ada tagihan supplier yang tertunggak saat ini.
                </p>
              )}
            </div>
          </div>
          {unpaidSupplierDebts.length > 0 && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => onPaySupplierDebt(unpaidSupplierDebts[0].id)}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
              >
                Bayar Tagihan Sekarang <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] text-emerald-700">Tercatat otomatis ke kas keluar</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. 4 KPI Summary Cards */}
      <MotionStaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-2 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Omzet (Total Penjualan)</span>
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(omzetTotal)}</p>
            <p className="text-[11px] text-[#10B981] font-semibold">
              {posLogs.length} transaksi kasir tercatat
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-2 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Laba Kotor (Gross Profit)</span>
              <ShoppingBag className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(labaKotor)}</p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              Margin <strong className="text-[#10B981]">{grossMarginPct}%</strong> • Est. HPP {formatRupiah(estimatedHpp)}
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-2 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Laba Bersih (Net Profit)</span>
              <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            </div>
            <p className={`text-xl font-extrabold tabular-nums ${labaBersih >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
              {formatRupiah(labaBersih)}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              Margin Bersih <strong>{netMarginPct}%</strong> setelah beban
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-2 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Total Beban Usaha</span>
              <Package className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(bebanUsaha)}</p>
            <p className="text-[11px] text-slate-500">Operasional, bahan &amp; utilitas</p>
          </MotionCard>
        </MotionStaggerItem>
      </MotionStaggerGroup>

      {/* 4. Grid 2 Kolom: Kinerja Penjualan + Waterfall Laba Rugi | Menu Terlaris + Inventori Ringkas */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Kinerja Penjualan & Target Harian */}
          <MotionCard hoverLift={false} className="rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Kinerja Penjualan &amp; Target Harian</h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  Grafik omzet realisasi vs target {formatRupiah(dailyTarget)}/hari
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                {(['Harian', 'Mingguan', 'Bulanan'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setChartPeriod(p)}
                    className={`px-2.5 py-1 rounded-lg transition-all active:scale-95 ${
                      chartPeriod === p
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Bar Chart dengan Garis Target */}
            <div className="relative h-44 pt-4 pb-2 flex items-end gap-2 sm:gap-4 border-b border-slate-100">
              <div
                className="absolute left-0 right-0 border-t-2 border-dashed border-indigo-400 pointer-events-none"
                style={{ bottom: `${Math.min(95, (dailyTarget / maxChartVal) * 100)}%` }}
              >
                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 rounded">
                  Target
                </span>
              </div>
              {chartBars.map((b, idx) => {
                const hPct = Math.max(6, Math.round((b.value / maxChartVal) * 100));
                return (
                  <div key={`${chartPeriod}-${idx}`} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                    <span className="text-[10px] font-semibold text-slate-600 hidden sm:inline tabular-nums">
                      {b.value >= 1000 ? `${Math.round(b.value / 1000)}rb` : b.value}
                    </span>
                    <MotionChartBar
                      percent={hPct}
                      delay={idx * 0.04}
                      className="w-full max-w-[36px] rounded-t-lg bg-gradient-to-t from-[#6366F1] to-[#8B5CF6]"
                      title={`${b.label}: ${formatRupiah(b.value)}`}
                    />
                    <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <p className="text-[11px] text-slate-500">Item Terjual (POS)</p>
                <p className="text-base font-extrabold text-slate-900 tabular-nums">{totalQtySold} Item</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Nilai Transaksi Rerata</p>
                <p className="text-base font-extrabold text-slate-900 tabular-nums">{formatRupiah(avgBasket)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Pencapaian Omzet</p>
                <p className="text-base font-extrabold text-[#10B981] tabular-nums">{omzetProgressPct}%</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
              <label className="text-slate-600 font-medium">Sesuaikan Target Harian (Rp):</label>
              <input
                type="number"
                min="0"
                step="50000"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Math.max(0, Number(e.target.value) || 0))}
                className="w-36 px-2.5 py-1 bg-white text-slate-900 border border-slate-200 rounded-lg font-semibold text-right tabular-nums"
              />
            </div>
          </MotionCard>

          {/* Struktur Laba Rugi UMKM (Waterfall Breakdown) */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  Struktur Laba Rugi UMKM (Waterfall Breakdown)
                </h3>
                <p className="text-xs text-gray-500">Alur kalkulasi laba bersih dari omzet hingga margin akhir</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                <p className="text-[10px] font-bold text-gray-500 uppercase">1. Omzet Total</p>
                <p className="text-sm font-extrabold text-gray-900 mt-1">{formatRupiah(omzetTotal)}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">100% Kas Masuk</p>
              </div>
              <div className="p-3 rounded-xl bg-red-50/60 border border-red-200">
                <p className="text-[10px] font-bold text-red-700 uppercase">2. HPP (Bahan)</p>
                <p className="text-sm font-extrabold text-red-700 mt-1">{formatRupiah(estimatedHpp)}</p>
                <p className="text-[11px] text-red-600 mt-0.5">{hppPct}% dari omzet</p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                <p className="text-[10px] font-bold text-indigo-700 uppercase">3. Laba Kotor</p>
                <p className="text-sm font-extrabold text-indigo-900 mt-1">{formatRupiah(labaKotor)}</p>
                <p className="text-[11px] text-indigo-700 mt-0.5">Beban: -{formatRupiah(bebanUsaha)}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[10px] font-bold text-emerald-700 uppercase">4. Laba Bersih</p>
                <p className="text-sm font-extrabold text-emerald-800 mt-1">{formatRupiah(labaBersih)}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Margin: {netMarginPct}%</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden flex">
                <div className="bg-red-500 h-full" style={{ width: `${Math.min(100, hppPct)}%` }} />
                <div className="bg-amber-400 h-full" style={{ width: `${Math.min(100, bebanPct)}%` }} />
                <div className="bg-emerald-600 h-full" style={{ width: `${Math.max(0, netMarginPct)}%` }} />
              </div>
              <div className="flex flex-wrap gap-4 text-[11px] text-gray-600">
                <span>🔴 HPP ({hppPct}%)</span>
                <span>🟡 Beban Usaha ({bebanPct}%)</span>
                <span>🟢 Laba Bersih ({netMarginPct}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Menu Terlaris & Status Inventori Ringkas */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Menu / Produk Terlaris</h3>
                <p className="text-[11px] text-gray-500">Kontribusi omzet terbesar ({menus.length} menu aktif)</p>
              </div>
              {onOpenMenuManager && (
                <button
                  type="button"
                  onClick={onOpenMenuManager}
                  className="text-[11px] font-bold text-emerald-700 hover:underline flex-shrink-0"
                >
                  Kelola Menu
                </button>
              )}
            </div>

            {topProducts.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center bg-gray-50 rounded-xl">
                Belum ada transaksi POS. Klik &ldquo;Tambah Penjualan / Kasir&rdquo;.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topProducts.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-gray-500">{p.qty} terjual</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs font-extrabold text-gray-900">{formatRupiah(p.revenue)}</p>
                      <p className="text-[10px] font-semibold text-emerald-700">{p.sharePct}% omzet</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold text-gray-900">Status Inventori Ringkas</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center p-2.5 rounded-xl bg-gray-50">
                <span className="text-gray-600">Total SKU Aktif</span>
                <span className="font-extrabold text-gray-900">{stocks.length} Item</span>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded-xl bg-gray-50">
                <span className="text-gray-600">Est. Nilai Aset Stok</span>
                <span className="font-extrabold text-gray-900">{formatRupiah(totalAssetValue)}</span>
              </div>
              <div className="flex justify-between items-center p-2.5 rounded-xl bg-red-50 border border-red-200">
                <span className="text-red-800 font-semibold">Perlu Restok Segera</span>
                <span className="font-extrabold text-red-700">{lowStocks.length} Bahan Baku</span>
              </div>
            </div>
            {onOpenStockManager ? (
              <button
                type="button"
                onClick={onOpenStockManager}
                className="block w-full text-center py-2 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800"
              >
                Buka Manajemen Stok Lengkap
              </button>
            ) : (
              <a
                href="#umkm-stok"
                className="block w-full text-center py-2 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800"
              >
                Buka Manajemen Stok Lengkap
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 5. Riwayat Penjualan Terkini (POS Log) */}
      <div id="pos-log" className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Riwayat Penjualan Terkini (POS Log)</h3>
            <p className="text-xs text-gray-500">Transaksi kasir terbaru yang otomatis masuk ke pemasukan kas</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={posSearch}
                onChange={(e) => {
                  setPosSearch(e.target.value);
                  setPosPage(1);
                }}
                placeholder="Cari no invoice / menu..."
                className="pl-8 pr-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>
            <select
              value={posMethodFilter}
              onChange={(e) => {
                setPosMethodFilter(e.target.value);
                setPosPage(1);
              }}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            >
              <option value="ALL">Semua Metode</option>
              <option value="QRIS">QRIS</option>
              <option value="Tunai">Tunai</option>
              <option value="Transfer">Transfer</option>
              <option value="Debit">Debit</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase">
                <th className="py-2.5 pr-3">No. Faktur</th>
                <th className="py-2.5 pr-3">Pelanggan & Menu</th>
                <th className="py-2.5 pr-3">Waktu</th>
                <th className="py-2.5 pr-3">Metode</th>
                <th className="py-2.5 pr-3">Total</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5">Kasir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagedPos.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="py-2.5 pr-3 font-mono font-bold text-gray-800">{p.invoiceNo}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-gray-900">{p.customer}</p>
                    <p className="text-[11px] text-gray-500">
                      {p.itemName} × {p.qty}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3 text-gray-600">{p.timeLabel}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                      {p.paymentMethod}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-extrabold text-gray-900">{formatRupiah(p.total)}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                      • {p.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-gray-600">{p.cashier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
          <span>
            Menampilkan {pagedPos.length} dari {filteredPos.length} transaksi POS
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={posPage <= 1}
              onClick={() => setPosPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 border border-gray-300 rounded-lg disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="px-2 font-semibold text-gray-700">
              Hal {posPage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={posPage >= totalPages}
              onClick={() => setPosPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 border border-gray-300 rounded-lg disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah Penjualan / Kasir */}
      {showPosModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Catat Penjualan Kasir (POS)</h3>
              <button type="button" onClick={() => setShowPosModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitPos} className="space-y-3 text-xs">
              {menus.length > 0 && (
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Pilih dari Daftar Menu</label>
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = menus.find((m) => m.id === e.target.value);
                      if (picked) {
                        setPosItemName(picked.name);
                        setPosPrice(String(picked.price));
                      }
                    }}
                    className="w-full px-3 py-2 bg-emerald-50/50 text-gray-900 border border-emerald-200 rounded-xl font-medium"
                  >
                    <option value="">-- Pilih Menu Cepat (Opsional) --</option>
                    {menus.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({formatRupiah(m.price)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Menu / Produk</label>
                <input
                  type="text"
                  value={posItemName}
                  onChange={(e) => setPosItemName(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jumlah (Qty)</label>
                  <input
                    type="number"
                    min="1"
                    value={posQty}
                    onChange={(e) => setPosQty(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={posPrice}
                    onChange={(e) => setPosPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Pelanggan</label>
                  <input
                    type="text"
                    value={posCustomer}
                    onChange={(e) => setPosCustomer(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Metode Bayar</label>
                  <select
                    value={posMethod}
                    onChange={(e) => setPosMethod(e.target.value as PosSaleLog['paymentMethod'])}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer">Transfer</option>
                    <option value="Debit">Debit</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Kasir</label>
                <input
                  type="text"
                  value={posCashier}
                  onChange={(e) => setPosCashier(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl"
              >
                Simpan Penjualan ({formatRupiah((Number(posQty) || 1) * (Number(posPrice) || 0))})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Buat Invoice Supplier */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Buat Invoice / Tagihan Supplier</h3>
              <button type="button" onClick={() => setShowInvoiceModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitInvoice} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Supplier</label>
                <input
                  type="text"
                  placeholder="mis. CV Sumber Susu Murni"
                  value={invSupplier}
                  onChange={(e) => setInvSupplier(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Nominal Tagihan (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    value={invAmount}
                    onChange={(e) => setInvAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl"
              >
                Simpan Tagihan Supplier
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
