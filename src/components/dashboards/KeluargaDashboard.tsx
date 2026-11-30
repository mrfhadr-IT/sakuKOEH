'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useDompetku } from '@/hooks/useDompetku';
import { hitungSppStatus, type ChildSpp } from '@/lib/finance/spp-reminder';
import { formatRupiah } from '@/lib/finance/format';
import CoreOverview from './CoreOverview';
import RumahTanggaBillsSuite, { type HouseholdBill } from './RumahTanggaBillsSuite';
import RumahTanggaOverviewSuite from './RumahTanggaOverviewSuite';
import { GraduationCap, CalendarCheck, ShieldCheck, CheckCircle2, Plus, Trash2, Pencil, CalendarDays, Wallet, LayoutGrid, Home } from 'lucide-react';

const DEFAULT_CHILDREN: ChildSpp[] = [
  { childId: 'anak-1', childName: 'Aisyah', schoolName: 'SD Harapan Bangsa', sppAmount: 650000, sppDueDay: 10 },
];

const DEFAULT_BILLS: HouseholdBill[] = [
  { id: 'b-1', name: 'Listrik PLN Pascabayar', category: 'Utilitas', amount: 620000, dueDay: 25, paid: false, owner: 'Ayah', autodebit: false },
  { id: 'b-2', name: 'WiFi IndiHome Fiber', category: 'Internet', amount: 385000, dueDay: 28, paid: false, owner: 'Ibu', autodebit: false },
  { id: 'b-3', name: 'PDAM Air Bersih', category: 'Utilitas', amount: 175000, dueDay: 20, paid: false, owner: 'Ibu', autodebit: false },
  { id: 'b-4', name: 'SPP Sekolah SD Anak', category: 'Pendidikan', amount: 650000, dueDay: 10, paid: true, owner: 'Kas Bersama', autodebit: false },
  { id: 'b-5', name: 'Iuran Keamanan & Sampah RT', category: 'Lingkungan', amount: 150000, dueDay: 18, paid: true, owner: 'Ibu', autodebit: false },
  { id: 'b-6', name: 'Proteksi Kesehatan Keluarga', category: 'Proteksi', amount: 420000, dueDay: 27, paid: false, owner: 'Ayah', autodebit: true },
];

export default function KeluargaDashboard() {
  const dompetku = useDompetku('keluarga');

  // ── Fitur Khusus 1: Reminder SPP Anak (tambah, bayar, hapus) ──
  const [children, setChildren] = useState<ChildSpp[]>(DEFAULT_CHILDREN);
  const [paidChildIds, setPaidChildIds] = useState<string[]>([]);
  const [childName, setChildName] = useState('');
  const [sppAmount, setSppAmount] = useState('');
  const [sppDueDay, setSppDueDay] = useState('10');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.keluarga.spp');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.children)) setChildren(parsed.children);
        if (Array.isArray(parsed.paidChildIds)) setPaidChildIds(parsed.paidChildIds);
      }
    } catch { /* ignore */ }
  }, []);

  const saveSppState = (nextChildren: ChildSpp[], nextPaid: string[]) => {
    setChildren(nextChildren);
    setPaidChildIds(nextPaid);
    localStorage.setItem('sakukita.keluarga.spp', JSON.stringify({ children: nextChildren, paidChildIds: nextPaid }));
  };

  const sppStatuses = useMemo(
    () => hitungSppStatus(children, new Set(paidChildIds)),
    [children, paidChildIds]
  );

  const handlePaySpp = (childId: string) => {
    saveSppState(children, [...paidChildIds, childId]);
  };

  const handleResetPaidSpp = (childId: string) => {
    saveSppState(children, paidChildIds.filter((id) => id !== childId));
  };

  const handleDeleteChild = (childId: string) => {
    saveSppState(
      children.filter((c) => c.childId !== childId),
      paidChildIds.filter((id) => id !== childId)
    );
  };

  const handleAddChild = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(sppAmount);
    if (!childName.trim() || amt <= 0) return;
    const next: ChildSpp = {
      childId: `anak-${Date.now()}`,
      childName: childName.trim(),
      schoolName: 'Sekolah',
      sppAmount: amt,
      sppDueDay: Math.min(28, Math.max(1, Number(sppDueDay) || 10)),
    };
    saveSppState([...children, next], paidChildIds);
    setChildName('');
    setSppAmount('');
  };

  // ── Fitur Khusus 2: Kalender Tagihan Rutin Rumah Tangga ──
  const [bills, setBills] = useState<HouseholdBill[]>(DEFAULT_BILLS);
  const [newBillName, setNewBillName] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDay, setNewBillDay] = useState('15');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.keluarga.bills');
      if (saved) setBills(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveBills = (next: HouseholdBill[]) => {
    setBills(next);
    localStorage.setItem('sakukita.keluarga.bills', JSON.stringify(next));
  };

  const toggleBillPaid = (id: string) => {
    const target = bills.find((b) => b.id === id);
    const nextPaid = target ? !target.paid : false;
    saveBills(bills.map((b) => (b.id === id ? { ...b, paid: !b.paid } : b)));
    if (target && nextPaid) {
      dompetku.addTransaction(
        'out',
        `Bayar Tagihan: ${target.name}`,
        target.amount,
        dompetku.cats[0]?.id || 'tagihan',
        dompetku.todayKey
      );
    }
  };

  const handleBatchPayBills = (ids: string[], accountLabel: string) => {
    const targets = bills.filter((b) => ids.includes(b.id) && !b.paid);
    if (targets.length === 0) return;
    saveBills(bills.map((b) => (ids.includes(b.id) ? { ...b, paid: true } : b)));
    for (const t of targets) {
      dompetku.addTransaction(
        'out',
        `Bayar Tagihan (${accountLabel}): ${t.name}`,
        t.amount,
        dompetku.cats[0]?.id || 'tagihan',
        dompetku.todayKey
      );
    }
  };

  const handleAddHouseholdBill = (bill: Omit<HouseholdBill, 'id' | 'paid'>) => {
    saveBills([
      ...bills,
      {
        ...bill,
        id: `b-${Date.now()}`,
        paid: false,
      },
    ]);
  };

  const handleToggleAutodebit = (id: string) => {
    saveBills(bills.map((b) => (b.id === id ? { ...b, autodebit: !b.autodebit } : b)));
  };

  const addBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newBillAmount);
    if (!newBillName.trim() || amt <= 0) return;
    saveBills([
      ...bills,
      {
        id: `b-${Date.now()}`,
        name: newBillName.trim(),
        amount: amt,
        dueDay: Math.min(28, Math.max(1, Number(newBillDay) || 15)),
        paid: false,
      },
    ]);
    setNewBillName('');
    setNewBillAmount('');
  };

  const deleteBill = (id: string) => {
    saveBills(bills.filter((b) => b.id !== id));
  };

  // ── Fitur Khusus 3: Dana Darurat Keluarga (setor, tarik, edit target) ──
  const [emergencySaved, setEmergencySaved] = useState(8500000);
  const [emergencyTarget, setEmergencyTarget] = useState(24000000);
  const [depositAmt, setDepositAmt] = useState('');
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('24000000');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.keluarga.emergency');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.saved === 'number') setEmergencySaved(parsed.saved);
        if (typeof parsed.target === 'number') setEmergencyTarget(parsed.target);
      }
    } catch { /* ignore */ }
  }, []);

  const persistEmergency = (saved: number, target: number) => {
    localStorage.setItem('sakukita.keluarga.emergency', JSON.stringify({ saved, target }));
  };

  const handleDepositEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmt);
    if (amt <= 0) return;
    const nextSaved = emergencySaved + amt;
    setEmergencySaved(nextSaved);
    persistEmergency(nextSaved, emergencyTarget);
    setDepositAmt('');
  };

  const handleWithdrawEmergency = () => {
    const amt = Number(depositAmt);
    if (amt <= 0) return;
    const nextSaved = Math.max(0, emergencySaved - amt);
    setEmergencySaved(nextSaved);
    persistEmergency(nextSaved, emergencyTarget);
    setDepositAmt('');
  };

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const nextTarget = Math.max(1, Number(targetInput) || emergencyTarget);
    setEmergencyTarget(nextTarget);
    persistEmergency(emergencySaved, nextTarget);
    setEditingTarget(false);
  };

  const emergencyPct = emergencyTarget > 0 ? Math.min(100, Math.round((emergencySaved / emergencyTarget) * 100)) : 0;

  type RtSection = 'ringkasan' | 'kalender' | 'keuangan' | 'darurat' | 'semua';
  const [activeSection, setActiveSection] = useState<RtSection>('ringkasan');
  const [addBillModalOpen, setAddBillModalOpen] = useState(false);
  const [addExpenseModalOpen, setAddExpenseModalOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Header Terpadu Mode Rumah Tangga */}
      <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full">
              PROFIL RUMAH TANGGA • sakuKOEH
            </span>
            <Link
              href="/pilih-kategori"
              className="text-[11px] font-semibold text-gray-500 hover:text-amber-700 underline"
            >
              Ganti Mode
            </Link>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1.5">
            Selamat datang di Keuangan Rumah Tangga
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Kelola anggaran bersama, anggota rumah tangga, kalender tagihan rutin, SPP anak, dan dana darurat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/budget"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
          >
            Atur Anggaran Bulanan
          </Link>
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'kalender' && activeSection !== 'semua') {
                setActiveSection('kalender');
              }
              setAddBillModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Tagihan Rutin
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'ringkasan' && activeSection !== 'semua') {
                setActiveSection('ringkasan');
              }
              setAddExpenseModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Catat Pengeluaran
          </button>
        </div>
      </div>

      {/* Navigasi Tab Mode Rumah Tangga */}
      <div className="bg-white rounded-2xl border border-gray-200 p-1.5 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        <button
          type="button"
          onClick={() => setActiveSection('ringkasan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'ringkasan'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Home className="w-3.5 h-3.5" /> Ringkasan
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('kalender')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'kalender'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" /> Kalender &amp; Tagihan
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('keuangan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'keuangan'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" /> Kas &amp; Anggaran
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('darurat')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'darurat'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> SPP &amp; Darurat
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('semua')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all col-span-2 sm:col-span-1 ${
            activeSection === 'semua'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" /> Semua
        </button>
      </div>

      {(activeSection === 'ringkasan' || activeSection === 'semua') && (
        <RumahTanggaOverviewSuite
          alok={dompetku.S.alok}
          cats={dompetku.cats}
          incCats={dompetku.incCats}
          tx={dompetku.tx}
          targets={dompetku.targets}
          todayKey={dompetku.todayKey}
          bills={bills}
          emergencySaved={emergencySaved}
          emergencyTarget={emergencyTarget}
          onAddTransaction={dompetku.addTransaction}
          onOpenCalendarTab={() => setActiveSection('kalender')}
          onOpenDaruratTab={() => setActiveSection('darurat')}
          externalExpenseModalOpen={addExpenseModalOpen}
          onExternalExpenseModalClose={() => setAddExpenseModalOpen(false)}
        />
      )}

      {(activeSection === 'kalender' || activeSection === 'semua') && (
        <RumahTanggaBillsSuite
          bills={bills}
          onToggleBillPaid={toggleBillPaid}
          onBatchPayBills={handleBatchPayBills}
          onAddBill={handleAddHouseholdBill}
          onDeleteBill={deleteBill}
          onToggleAutodebit={handleToggleAutodebit}
          externalAddModalOpen={addBillModalOpen}
          onExternalAddModalClose={() => setAddBillModalOpen(false)}
        />
      )}

      {(activeSection === 'keuangan' || activeSection === 'semua') && (
        <CoreOverview
          category="keluarga"
          title="Dashboard Keuangan Rumah Tangga"
          subtitle="Kelola anggaran rumah tangga, kategori belanja, reminder SPP anak, dan dana darurat."
          heroGradient="bg-gradient-to-r from-amber-500 to-orange-600"
          accentBg="bg-amber-600"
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

      {(activeSection === 'darurat' || activeSection === 'semua') && (
      <div>
        <h2 className="text-base font-extrabold text-gray-900 mb-3">Fitur Khusus Rumah Tangga: SPP, Tagihan &amp; Dana Darurat</h2>
        <div className="grid lg:grid-cols-3 gap-6">
          {/* 1. Reminder SPP Anak */}
          <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-700 font-bold">
              <GraduationCap className="w-5 h-5" />
              <h3>Reminder SPP Anak</h3>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {sppStatuses.map((item) => (
                <div key={item.childId} className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{item.childName}</p>
                    <p className="text-xs text-amber-800">{formatRupiah(item.sppAmount)} • {item.pesanReminder}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePaySpp(item.childId)}
                      className="px-2.5 py-1 bg-amber-600 text-white text-xs font-semibold rounded-lg"
                    >
                      Bayar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteChild(item.childId)}
                      aria-label="Hapus anak"
                      className="p-1 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {children
                .filter((c) => paidChildIds.includes(c.childId))
                .map((c) => (
                  <div key={c.childId} className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-800 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {c.childName} • Lunas ({formatRupiah(c.sppAmount)})
                    </span>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => handleResetPaidSpp(c.childId)} className="underline text-gray-500">
                        Batal
                      </button>
                      <button type="button" onClick={() => handleDeleteChild(c.childId)} className="p-1 text-gray-400 hover:text-red-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
            <form onSubmit={handleAddChild} className="space-y-2 pt-2 border-t border-gray-100">
              <input type="text" placeholder="Nama anak" value={childName} onChange={(e) => setChildName(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
              <div className="flex gap-1.5">
                <input type="number" min="1" placeholder="SPP (Rp)" value={sppAmount} onChange={(e) => setSppAmount(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
                <input type="number" min="1" max="28" placeholder="Tgl" value={sppDueDay} onChange={(e) => setSppDueDay(e.target.value)}
                  className="w-16 min-w-0 px-2 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" title="Tanggal jatuh tempo" />
                <button type="submit" className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold flex-shrink-0">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* 2. Kalender Tagihan Rutin */}
          <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-700 font-bold">
              <CalendarCheck className="w-5 h-5" />
              <h3>Kalender Tagihan Rutin</h3>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {bills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 gap-2">
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold truncate ${bill.paid ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {bill.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatRupiah(bill.amount)} • Tgl {bill.dueDay}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleBillPaid(bill.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        bill.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-gray-300 text-gray-700'
                      }`}
                    >
                      {bill.paid ? 'Lunas' : 'Bayar'}
                    </button>
                    <button type="button" onClick={() => deleteBill(bill.id)} aria-label="Hapus tagihan"
                      className="p-1 text-gray-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={addBill} className="space-y-2 pt-2 border-t border-gray-100">
              <input type="text" placeholder="Nama tagihan baru (mis. Gas / BPJS)" value={newBillName} onChange={(e) => setNewBillName(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
              <div className="flex gap-1.5">
                <input type="number" min="1" placeholder="Nominal (Rp)" value={newBillAmount} onChange={(e) => setNewBillAmount(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" required />
                <input type="number" min="1" max="28" placeholder="Tgl" value={newBillDay} onChange={(e) => setNewBillDay(e.target.value)}
                  className="w-16 min-w-0 px-2 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl" />
                <button type="submit" className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold flex-shrink-0">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* 3. Dana Darurat Rumah Tangga */}
          <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-700 font-bold">
                <ShieldCheck className="w-5 h-5" />
                <h3>Dana Darurat Rumah Tangga</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTargetInput(String(emergencyTarget));
                  setEditingTarget((v) => !v);
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-900 inline-flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" /> Ubah Target
              </button>
            </div>

            {editingTarget && (
              <form onSubmit={handleSaveTarget} className="flex gap-2 bg-amber-50 p-2 rounded-xl">
                <input
                  type="number"
                  min="1"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-lg"
                />
                <button type="submit" className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg">
                  Simpan
                </button>
              </form>
            )}

            <div className="space-y-2">
              <div className="flex justify-between text-xs text-gray-500">
                <span>Terkumpul</span>
                <span>Target ({emergencyPct}%)</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-900">
                <span>{formatRupiah(emergencySaved)}</span>
                <span>{formatRupiah(emergencyTarget)}</span>
              </div>
              <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${emergencyPct}%` }} />
              </div>
            </div>

            <form onSubmit={handleDepositEmergency} className="space-y-2 pt-2 border-t border-gray-100">
              <input
                type="number"
                min="1"
                placeholder="Nominal setor / tarik (Rp)"
                value={depositAmt}
                onChange={(e) => setDepositAmt(e.target.value)}
                className="w-full min-w-0 px-3 py-2 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <button type="submit" className="py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl">
                  + Setor
                </button>
                <button type="button" onClick={handleWithdrawEmergency} className="py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-xl">
                  - Tarik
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
