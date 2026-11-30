'use client';

import React, { useMemo, useState } from 'react';
import { formatRupiah } from '@/lib/finance/format';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Lightbulb,
  List,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';

export interface HouseholdBill {
  id: string;
  name: string;
  category?: string;
  amount: number;
  dueDay: number;
  paid: boolean;
  autodebit?: boolean;
  owner?: 'Ayah' | 'Ibu' | 'Kas Bersama';
  code?: string;
}

interface RumahTanggaBillsSuiteProps {
  bills: HouseholdBill[];
  onToggleBillPaid: (id: string) => void;
  onBatchPayBills: (ids: string[], accountLabel: string) => void;
  onAddBill: (bill: Omit<HouseholdBill, 'id' | 'paid'>) => void;
  onDeleteBill: (id: string) => void;
  onToggleAutodebit: (id: string) => void;
  externalAddModalOpen?: boolean;
  onExternalAddModalClose?: () => void;
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const WEEKDAYS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];

export default function RumahTanggaBillsSuite({
  bills,
  onToggleBillPaid,
  onBatchPayBills,
  onAddBill,
  onDeleteBill,
  onToggleAutodebit,
  externalAddModalOpen,
  onExternalAddModalClose,
}: RumahTanggaBillsSuiteProps) {
  const now = new Date();
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [calendarMode, setCalendarMode] = useState<'Kalender' | 'Timeline'>('Kalender');
  const [tableFilter, setTableFilter] = useState<'all' | 'unpaid' | 'critical' | 'paid' | 'autodebit'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    bills.filter((b) => !b.paid && !b.autodebit).slice(0, 2).map((b) => b.id)
  );
  const [sourceAccount, setSourceAccount] = useState('Rekening Kas Rumah Tangga');
  const [waReminder, setWaReminder] = useState(true);

  const [internalAddOpen, setInternalAddOpen] = useState(false);
  const showAddModal = externalAddModalOpen ?? internalAddOpen;
  const setShowAddModal = (v: boolean) => {
    setInternalAddOpen(v);
    if (!v) onExternalAddModalClose?.();
  };

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('Utilitas');
  const [newAmount, setNewAmount] = useState('');
  const [newDay, setNewDay] = useState('15');
  const [newOwner, setNewOwner] = useState<'Ayah' | 'Ibu' | 'Kas Bersama'>('Kas Bersama');
  const [newAutodebit, setNewAutodebit] = useState(false);

  const todayDay = now.getDate();

  const isCriticalBill = (b: HouseholdBill) => {
    if (b.paid || b.autodebit) return false;
    return b.dueDay - todayDay <= 3;
  };

  // ── 4 KPI Ringkasan ──
  const totalAmount = useMemo(() => bills.reduce((s, b) => s + b.amount, 0), [bills]);
  const paidBills = useMemo(() => bills.filter((b) => b.paid), [bills]);
  const unpaidBills = useMemo(() => bills.filter((b) => !b.paid), [bills]);
  const criticalBills = useMemo(() => bills.filter(isCriticalBill), [bills, todayDay]);
  const autodebitBills = useMemo(() => bills.filter((b) => b.autodebit), [bills]);

  const paidAmount = useMemo(() => paidBills.reduce((s, b) => s + b.amount, 0), [paidBills]);
  const unpaidAmount = useMemo(() => unpaidBills.reduce((s, b) => s + b.amount, 0), [unpaidBills]);
  const paidPct = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 1000) / 10 : 0;
  const projectedNextMonth = Math.round(totalAmount * 0.95);

  // ── Grid Kalender Bulanan ──
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday-first offset (0 = Sen .. 6 = Min)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });
    while (cells.length % 7 !== 0) cells.push({ day: null });
    return cells;
  }, [viewMonth, viewYear]);

  // ── Penyelesaian Cepat (Batch Mode) ──
  const validSelected = useMemo(
    () => bills.filter((b) => selectedIds.includes(b.id) && !b.paid),
    [bills, selectedIds]
  );
  const selectedSubtotal = useMemo(
    () => validSelected.reduce((s, b) => s + b.amount, 0),
    [validSelected]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // ── Pembagian Beban Rumah Tangga ──
  const ownerBreakdown = useMemo(() => {
    const owners: Array<'Ayah' | 'Ibu' | 'Kas Bersama'> = ['Ayah', 'Ibu', 'Kas Bersama'];
    const total = totalAmount || 1;
    return owners.map((owner) => {
      const items = bills.filter((b) => (b.owner || 'Kas Bersama') === owner);
      const sumAmt = items.reduce((s, b) => s + b.amount, 0);
      return {
        owner,
        amount: sumAmt,
        pct: Math.round((sumAmt / total) * 1000) / 10,
        names: items.map((i) => i.name).slice(0, 3).join(', ') || 'Belum ada tagihan',
      };
    });
  }, [bills, totalAmount]);

  // ── Filter Tabel Rincian ──
  const filteredBills = useMemo(() => {
    return [...bills]
      .sort((a, b) => a.dueDay - b.dueDay)
      .filter((b) => {
        if (tableFilter === 'unpaid') return !b.paid;
        if (tableFilter === 'paid') return b.paid;
        if (tableFilter === 'critical') return isCriticalBill(b);
        if (tableFilter === 'autodebit') return Boolean(b.autodebit);
        return true;
      });
  }, [bills, tableFilter, todayDay]);

  const handleSubmitNewBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newAmount);
    if (!newName.trim() || amt <= 0) return;
    onAddBill({
      name: newName.trim(),
      category: newCat,
      amount: amt,
      dueDay: Math.min(28, Math.max(1, Number(newDay) || 15)),
      owner: newOwner,
      autodebit: newAutodebit,
    });
    setNewName('');
    setNewAmount('');
    setShowAddModal(false);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 4 Kartu KPI Tagihan Rumah Tangga */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Total Tagihan ({MONTH_NAMES[viewMonth].slice(0, 3)})</span>
            <CalendarDays className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(totalAmount)}</p>
          <p className="text-[11px] text-gray-600">
            {bills.length} Tagihan • {autodebitBills.length} Autodebet aktif
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Sudah Dibayar</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-emerald-700">{formatRupiah(paidAmount)}</p>
          <p className="text-[11px] text-emerald-700 font-semibold">
            {paidBills.length} Lunas ({paidPct}%) • Bebas denda
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Menunggu / Jatuh Tempo</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(unpaidAmount)}</p>
          <p className="text-[11px] text-red-600 font-semibold">
            {criticalBills.length} Kritis (&le; 3 hari) • {unpaidBills.length} Menunggu
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Proyeksi Bulan Depan</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(projectedNextMonth)}</p>
          <p className="text-[11px] text-emerald-700 font-semibold">
            Target hemat 5% dari efisiensi listrik &amp; air
          </p>
        </div>
      </div>

      {/* 2. Grid Kalender / Timeline + Sidebar Penyelesaian Cepat */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Kiri: Kalender & Timeline */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-gray-900">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h3>
              <div className="flex items-center gap-1">
                <button type="button" onClick={prevMonth} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                  <ChevronLeft className="w-4 h-4 text-gray-700" />
                </button>
                <button type="button" onClick={nextMonth} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                  <ChevronRight className="w-4 h-4 text-gray-700" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMonth(now.getMonth());
                    setViewYear(now.getFullYear());
                  }}
                  className="px-2.5 py-1 text-xs font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700"
                >
                  Hari Ini
                </button>
              </div>
            </div>

            <div className="bg-gray-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCalendarMode('Kalender')}
                className={`px-3 py-1 rounded-lg inline-flex items-center gap-1 ${
                  calendarMode === 'Kalender' ? 'bg-white text-amber-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" /> Kalender
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode('Timeline')}
                className={`px-3 py-1 rounded-lg inline-flex items-center gap-1 ${
                  calendarMode === 'Timeline' ? 'bg-white text-amber-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <List className="w-3.5 h-3.5" /> Timeline
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600">
            <div className="flex flex-wrap items-center gap-3">
              <span>🟢 Lunas ({paidBills.length})</span>
              <span>🔴 Kritis / Dekat ({criticalBills.length})</span>
              <span>🔵 Mendatang ({Math.max(0, unpaidBills.length - criticalBills.length)})</span>
              <span>⚙️ Autodebet ({autodebitBills.length})</span>
            </div>
            <span className="text-gray-400 italic">Klik tagihan pada kalender untuk pilih / bayar cepat</span>
          </div>

          {calendarMode === 'Kalender' ? (
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-2 text-center text-[10px] font-bold text-gray-500">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
                {calendarCells.map((cell, idx) => {
                  const dayBills = cell.day ? bills.filter((b) => b.dueDay === cell.day) : [];
                  const isToday =
                    cell.day === todayDay &&
                    viewMonth === now.getMonth() &&
                    viewYear === now.getFullYear();
                  return (
                    <div
                      key={idx}
                      className={`min-h-[78px] p-1.5 flex flex-col gap-1 ${
                        cell.day ? (isToday ? 'bg-amber-50/60' : 'bg-white') : 'bg-gray-50/50'
                      }`}
                    >
                      {cell.day && (
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[11px] font-bold ${
                              isToday
                                ? 'bg-amber-600 text-white px-1.5 py-0.5 rounded-md'
                                : 'text-gray-700'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {isToday && <span className="text-[9px] font-bold text-amber-700">HARI INI</span>}
                        </div>
                      )}
                      {dayBills.map((b) => {
                        const crit = isCriticalBill(b);
                        const badgeCls = b.paid
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : crit
                            ? 'bg-red-50 border-red-200 text-red-800'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-800';
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => (b.paid ? onToggleBillPaid(b.id) : toggleSelect(b.id))}
                            className={`w-full text-left p-1 rounded-md border text-[10px] leading-tight transition-all hover:opacity-90 ${badgeCls}`}
                            title={`${b.name} (${formatRupiah(b.amount)})`}
                          >
                            <p className="font-bold truncate">{b.name}</p>
                            <p className="font-semibold">{formatRupiah(b.amount)}</p>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredBills.map((b) => (
                <div key={b.id} className="p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 font-extrabold flex flex-col items-center justify-center flex-shrink-0">
                      <span className="text-[9px] uppercase">Tgl</span>
                      <span>{b.dueDay}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 truncate">{b.name}</p>
                      <p className="text-[11px] text-gray-500">
                        {b.category || 'Tagihan'} • {b.owner || 'Kas Bersama'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <span className="font-extrabold text-gray-900">{formatRupiah(b.amount)}</span>
                    <button
                      type="button"
                      onClick={() => onToggleBillPaid(b.id)}
                      className={`px-2.5 py-1 rounded-lg font-bold ${
                        b.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-600 text-white'
                      }`}
                    >
                      {b.paid ? 'Lunas' : 'Bayar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kanan: Penyelesaian Cepat, Pembagian Beban & Tips Efisiensi */}
        <div className="lg:col-span-4 space-y-5">
          {/* Penyelesaian Cepat (Batch Mode) */}
          <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <h3>Penyelesaian Cepat</h3>
              </div>
              <span className="text-[10px] font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full">
                Batch Mode
              </span>
            </div>

            {validSelected.length === 0 ? (
              <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl text-center">
                Centang tagihan belum dibayar di tabel atau kalender untuk bayar sekaligus.
              </p>
            ) : (
              <div className="space-y-1.5">
                {validSelected.map((b) => (
                  <div key={b.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-gray-50">
                    <span className="font-semibold text-gray-800 truncate">{b.name}</span>
                    <span className="font-bold text-gray-900 flex-shrink-0">{formatRupiah(b.amount)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
              <span className="text-gray-600">Subtotal Terpilih ({validSelected.length})</span>
              <span className="text-base font-extrabold text-gray-900">{formatRupiah(selectedSubtotal)}</span>
            </div>

            <div className="text-xs space-y-1">
              <label className="block text-[11px] font-semibold text-gray-600">Sumber Dana Pembayaran</label>
              <select
                value={sourceAccount}
                onChange={(e) => setSourceAccount(e.target.value)}
                className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
              >
                <option value="Rekening Kas Rumah Tangga">Rekening Kas Rumah Tangga</option>
                <option value="Dompet Utama Bersama">Dompet Utama Bersama</option>
                <option value="Tabungan Operasional">Tabungan Operasional</option>
              </select>
            </div>

            <button
              type="button"
              disabled={validSelected.length === 0}
              onClick={() => {
                onBatchPayBills(
                  validSelected.map((b) => b.id),
                  sourceAccount
                );
                setSelectedIds([]);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" /> Bayar Tagihan Terpilih ({formatRupiah(selectedSubtotal)})
            </button>
          </div>

          {/* Pembagian Beban Rumah Tangga */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
              <Users className="w-4 h-4 text-amber-600" />
              <h3>Pembagian Beban Rumah Tangga</h3>
            </div>
            <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden flex">
              <div className="bg-gray-900 h-full" style={{ width: `${ownerBreakdown[0].pct}%` }} />
              <div className="bg-emerald-600 h-full" style={{ width: `${ownerBreakdown[1].pct}%` }} />
              <div className="bg-amber-500 h-full" style={{ width: `${ownerBreakdown[2].pct}%` }} />
            </div>
            <div className="space-y-2 text-xs">
              {ownerBreakdown.map((o) => (
                <div key={o.owner} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900">{o.owner}</p>
                    <p className="text-[11px] text-gray-500 truncate">{o.names}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-extrabold text-gray-900">{formatRupiah(o.amount)}</p>
                    <p className="text-[11px] text-gray-500">{o.pct}%</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tips Efisiensi Tagihan */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
              <Lightbulb className="w-4 h-4 text-amber-600" />
              <span>Tips Efisiensi Tagihan</span>
            </div>
            <p className="text-amber-900 leading-relaxed">
              Mengatur timer AC malam dan mematikan dispenser saat tidur dapat menghemat listrik hingga ±Rp75.000/bulan.
            </p>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-amber-200 cursor-pointer">
              <span className="inline-flex items-center gap-1.5 font-bold text-gray-800">
                <Bell className="w-3.5 h-3.5 text-amber-600" /> Pengingat Jatuh Tempo H-2
              </span>
              <input
                type="checkbox"
                checked={waReminder}
                onChange={(e) => setWaReminder(e.target.checked)}
                className="accent-amber-600 w-4 h-4"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 3. Tabel Rincian & Aksi Pembayaran Tagihan */}
      <div id="rt-tagihan-tabel" className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Rincian &amp; Aksi Pembayaran Tagihan</h3>
            <p className="text-xs text-gray-500">Pilih beberapa tagihan sekaligus untuk pembayaran cepat</p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: 'all', label: `Semua (${bills.length})` },
                { id: 'unpaid', label: `Belum Dibayar (${unpaidBills.length})` },
                { id: 'critical', label: `Segera Jatuh Tempo (${criticalBills.length})` },
                { id: 'paid', label: `Sudah Lunas (${paidBills.length})` },
                { id: 'autodebit', label: `Autodebet (${autodebitBills.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTableFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl font-bold ${
                  tableFilter === f.id ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase">
                <th className="py-2.5 pr-2">Pilih</th>
                <th className="py-2.5 pr-3">Nama Tagihan</th>
                <th className="py-2.5 pr-3">Kategori</th>
                <th className="py-2.5 pr-3">Jatuh Tempo</th>
                <th className="py-2.5 pr-3">Penanggung Jawab</th>
                <th className="py-2.5 pr-3">Nominal</th>
                <th className="py-2.5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredBills.map((b) => {
                const crit = isCriticalBill(b);
                return (
                  <tr key={b.id} className="hover:bg-gray-50">
                    <td className="py-2.5 pr-2">
                      {!b.paid && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(b.id)}
                          onChange={() => toggleSelect(b.id)}
                          className="accent-amber-600 w-4 h-4"
                        />
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className={`font-bold ${b.paid ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                        {b.name}
                      </p>
                      {b.autodebit && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-indigo-700 font-semibold">
                          <RefreshCw className="w-2.5 h-2.5" /> Autodebet Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                        {b.category || 'Umum'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`font-semibold ${
                          b.paid ? 'text-emerald-700' : crit ? 'text-red-600' : 'text-gray-700'
                        }`}
                      >
                        Tgl {b.dueDay} {b.paid ? '(Lunas)' : crit ? '(Segera)' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-gray-700">{b.owner || 'Kas Bersama'}</td>
                    <td className="py-2.5 pr-3 font-extrabold text-gray-900">{formatRupiah(b.amount)}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleBillPaid(b.id)}
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            b.paid
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-600 hover:bg-amber-700 text-white'
                          }`}
                        >
                          {b.paid ? 'Lunas' : 'Bayar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleAutodebit(b.id)}
                          title="Toggle Autodebet"
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                            b.autodebit ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-500'
                          }`}
                        >
                          Auto
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBill(b.id)}
                          aria-label="Hapus tagihan"
                          className="p-1 text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Tagihan Rutin */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Tambah Tagihan Rutin Rumah Tangga</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewBill} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Nama Tagihan</label>
                <input
                  type="text"
                  placeholder="mis. Listrik PLN Pascabayar"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Kategori</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="Utilitas">Utilitas</option>
                    <option value="Internet">Internet</option>
                    <option value="Pendidikan">Pendidikan</option>
                    <option value="Lingkungan">Lingkungan</option>
                    <option value="Hiburan">Hiburan</option>
                    <option value="Proteksi">Proteksi</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Penanggung Jawab</label>
                  <select
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value as 'Ayah' | 'Ibu' | 'Kas Bersama')}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="Ayah">Ayah</option>
                    <option value="Ibu">Ibu</option>
                    <option value="Kas Bersama">Kas Bersama</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Tanggal Jatuh Tempo (1–28)</label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAutodebit}
                  onChange={(e) => setNewAutodebit(e.target.checked)}
                  className="accent-amber-600"
                />
                <span className="font-semibold text-gray-700">Aktifkan Autodebet Bulanan</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" /> Simpan Tagihan Rutin
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
