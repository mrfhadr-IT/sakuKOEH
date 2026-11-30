'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useDompetku } from '@/hooks/useDompetku';
import { hitungBatasHarian } from '@/lib/finance/daily-limit';
import { analyzeCostRadar } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import { getJakartaDateParts } from '@/lib/finance/engine';
import CoreOverview from './CoreOverview';
import CostRadarFoodPanel from './CostRadarFoodPanel';
import PelajarStitchSuite from './PelajarStitchSuite';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { CalendarClock, Radar, Users, AlertTriangle, CheckCircle2, Plus, Trash2, GraduationCap, Wallet, LayoutGrid } from 'lucide-react';

interface SplitMember {
  id: string;
  name: string;
  paid: boolean;
}

export default function PelajarDashboard() {
  const dompetku = useDompetku('pelajar');

  // ── Fitur Khusus 1: Batas Pengeluaran Harian ──
  const [allowanceDay, setAllowanceDay] = useState(1);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.pelajar.allowance_day');
      if (saved) setAllowanceDay(Math.min(28, Math.max(1, Number(saved) || 1)));
    } catch { /* ignore */ }
  }, []);

  const updateAllowanceDay = (day: number) => {
    const clean = Math.min(28, Math.max(1, day || 1));
    setAllowanceDay(clean);
    localStorage.setItem('sakukita.pelajar.allowance_day', String(clean));
  };

  const incomeMonth = dompetku.sum(dompetku.tx.filter(dompetku.isIn));
  const expenseMonth = dompetku.sum(dompetku.tx.filter((t) => !dompetku.isIn(t)));
  const currentBalance = Math.max(0, dompetku.S.alok + incomeMonth - expenseMonth);

  const jakarta = getJakartaDateParts();
  const [yStr, mStr] = jakarta.monthKey.split('-');
  const prevDate = new Date(Number(yStr), Number(mStr) - 2, 1);
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const plannedSaving = dompetku.targets.reduce((s, t) => s + Math.max(0, Math.round((t.t - t.v) / 6)), 0);

  const dailyLimit = useMemo(
    () =>
      hitungBatasHarian({
        sisaUang: currentBalance,
        tanggalKiriman: allowanceDay,
        alokasiTabungan: plannedSaving,
        pengeluaranAktual: expenseMonth,
      }),
    [currentBalance, allowanceDay, plannedSaving, expenseMonth]
  );

  // ── Fitur Khusus 2: Cost Radar (dengan perbandingan bulan lalu & kategori) ──
  const radarSignals = useMemo(() => {
    const toRadar = (arr: typeof dompetku.tx) =>
      arr
        .filter((t) => !dompetku.isIn(t))
        .map((t) => ({
          id: t.id,
          categoryId: t.c,
          categoryName: dompetku.cats.find((c) => c.id === t.c)?.n ?? t.c,
          amount: t.a,
          transactionDate: t.d,
        }));

    const thisMonthTx = toRadar(dompetku.tx.filter((t) => t.d.startsWith(jakarta.monthKey)));
    const lastMonthTx = toRadar(dompetku.tx.filter((t) => t.d.startsWith(prevMonthKey)));
    const totalBudget = dompetku.cats.reduce((s, c) => s + c.b, 0);

    return analyzeCostRadar(thisMonthTx, lastMonthTx, {
      categories: dompetku.cats.map((c) => ({ id: c.id, name: c.n, budget: c.b })),
      periodProgress: jakarta.day / Math.max(1, jakarta.daysInMonth),
      totalBudget,
    });
  }, [dompetku.tx, dompetku.cats, dompetku.isIn, jakarta.monthKey, jakarta.day, jakarta.daysInMonth, prevMonthKey]);

  const spentToday = useMemo(
    () =>
      dompetku.tx
        .filter((t) => !dompetku.isIn(t) && t.d === jakarta.dateKey)
        .reduce((s, t) => s + t.a, 0),
    [dompetku.tx, dompetku.isIn, jakarta.dateKey]
  );

  // ── Fitur Khusus 3: Split Bill Teman (tambah/hapus teman & tandai lunas) ──
  const [billTitle, setBillTitle] = useState('Nongkrong & Kopi');
  const [billTotal, setBillTotal] = useState(120000);
  const [members, setMembers] = useState<SplitMember[]>([
    { id: '1', name: 'Saya', paid: true },
    { id: '2', name: 'Budi', paid: false },
    { id: '3', name: 'Siti', paid: false },
  ]);
  const [newMember, setNewMember] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.pelajar.splitbill');
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.billTitle === 'string') setBillTitle(p.billTitle);
        if (typeof p.billTotal === 'number') setBillTotal(p.billTotal);
        if (Array.isArray(p.members)) setMembers(p.members);
      }
    } catch { /* ignore */ }
  }, []);

  const persistSplit = (nextTitle: string, nextTotal: number, nextMembers: SplitMember[]) => {
    localStorage.setItem(
      'sakukita.pelajar.splitbill',
      JSON.stringify({ billTitle: nextTitle, billTotal: nextTotal, members: nextMembers })
    );
  };

  const addMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.trim()) return;
    const next = [...members, { id: Date.now().toString(), name: newMember.trim(), paid: false }];
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
    setNewMember('');
  };

  const toggleMemberPaid = (id: string) => {
    const next = members.map((m) => (m.id === id ? { ...m, paid: !m.paid } : m));
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    const next = members.filter((m) => m.id !== id);
    setMembers(next);
    persistSplit(billTitle, billTotal, next);
  };

  const perPerson = members.length > 0 ? Math.ceil(billTotal / members.length) : 0;

  const statusColors = {
    aman: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'hati-hati': 'bg-amber-50 text-amber-700 border-amber-200',
    kritis: 'bg-red-50 text-red-700 border-red-200',
  };

  type PelajarSection = 'ringkasan' | 'radar' | 'keuangan' | 'semua';
  const [activeSection, setActiveSection] = useState<PelajarSection>('ringkasan');
  const [txModalOpen, setTxModalOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Header Terpadu Mode Pelajar */}
      <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
              PROFIL PELAJAR / MAHASISWA • sakuKOEH
            </span>
            <Link
              href="/pilih-kategori"
              className="text-[11px] font-semibold text-gray-500 hover:text-indigo-700 underline"
            >
              Ganti Mode
            </Link>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-1.5">
            Selamat datang di Keuangan Pelajar
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Pantau arus kas uang saku, batas belanja harian, Cost Radar, rekomendasi makanan hemat, dan split bill.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSection('radar');
              setTimeout(() => {
                document.getElementById('pelajar-splitbill')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
          >
            <Users className="w-3.5 h-3.5" /> Split Bill Cepat
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'ringkasan' && activeSection !== 'semua') {
                setActiveSection('ringkasan');
              }
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Tambah Transaksi
          </button>
        </div>
      </div>

      {/* Navigasi Tab Mode Pelajar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-1.5 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => setActiveSection('ringkasan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'ringkasan'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" /> Ringkasan
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('radar')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'radar'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Radar className="w-3.5 h-3.5" /> Cost Radar &amp; Makanan
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('keuangan')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'keuangan'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" /> Kas &amp; Anggaran
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('semua')}
          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSection === 'semua'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" /> Tampilkan Semua
        </button>
      </div>

      {(activeSection === 'ringkasan' || activeSection === 'semua') && (
        <PelajarStitchSuite
          currentBalance={currentBalance}
          incomeMonth={incomeMonth}
          expenseMonth={expenseMonth}
          spentToday={spentToday}
          allowanceDay={allowanceDay}
          dailyLimit={dailyLimit}
          radarSignals={radarSignals}
          cats={dompetku.cats}
          incCats={dompetku.incCats}
          tx={dompetku.tx}
          targets={dompetku.targets}
          todayKey={dompetku.todayKey}
          onAddTransaction={dompetku.addTransaction}
          onOpenRadarTab={() => setActiveSection('radar')}
          externalTxModalOpen={txModalOpen}
          onExternalTxModalClose={() => setTxModalOpen(false)}
        />
      )}

      {(activeSection === 'keuangan' || activeSection === 'semua') && (
        <CoreOverview
          category="pelajar"
          title="Dashboard Pelajar & Mahasiswa"
          subtitle="Atur uang saku, kelola kategori jajan, pantau batas harian, dan split bill teman."
          heroGradient="bg-gradient-to-r from-indigo-600 to-blue-700"
          accentBg="bg-indigo-600"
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

      {(activeSection === 'radar' || activeSection === 'semua') && (
      <div>
        <h2 className="text-base font-extrabold text-gray-900 mb-3">Fitur Khusus Pelajar: Batas Harian, Cost Radar &amp; Split Bill</h2>
        <div className="grid lg:grid-cols-3 gap-6">
          {/* 1. Batas Pengeluaran Harian */}
          <div className="bg-white rounded-2xl border border-indigo-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-indigo-700 font-bold">
              <CalendarClock className="w-5 h-5" />
              <h3>Batas Pengeluaran Harian</h3>
            </div>
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-medium text-gray-600">Uang Saku / Saldo Awal (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={dompetku.S.alok}
                  onChange={(e) => dompetku.updateAlok(Number(e.target.value) || 0)}
                  className="w-full min-w-0 mt-1 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600">Tanggal Kiriman Berikutnya (1–28)</label>
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={allowanceDay}
                  onChange={(e) => updateAllowanceDay(Number(e.target.value))}
                  className="w-full min-w-0 mt-1 px-3 py-2 text-sm bg-white text-gray-900 border border-gray-300 rounded-xl"
                />
              </div>
            </div>
            <div className={`rounded-xl border p-4 space-y-1 ${statusColors[dailyLimit.status]}`}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase">Jatah Aman Per Hari</p>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/70">
                  {dailyLimit.statusLabel}
                </span>
              </div>
              <p className="text-2xl font-extrabold">{formatRupiah(dailyLimit.batasHarian)}</p>
              <p className="text-xs">
                Dana fleksibel {formatRupiah(dailyLimit.danaFleksibel)} ÷ <strong>{dailyLimit.sisaHari} hari</strong>
              </p>
              <p className="text-xs pt-1">{dailyLimit.pesanStatus}</p>
            </div>
          </div>

          {/* 2. Cost Radar + Smart Food & Budget Recommendation */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-indigo-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-indigo-700 font-bold">
              <Radar className="w-5 h-5" />
              <h3>Cost Radar (Deteksi Kebocoran & Rekomendasi Makanan)</h3>
            </div>
            {radarSignals.length === 0 ? (
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-800 space-y-1">
                  <p className="font-bold">Belum Ada Kebocoran Terdeteksi</p>
                  <p>
                    Cost Radar memantau otomatis jika ada lonjakan kategori atau ≥4 transaksi kecil (≤Rp 25.000) dalam 7 hari terakhir.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {radarSignals.map((sig, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                      sig.severity === 'danger' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">{sig.categoryName}</p>
                      <p>{sig.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <CostRadarFoodPanel dailyLimit={dailyLimit.batasHarian} spentToday={spentToday} />
            <ContextualLiteracyCard context="cost_radar" mode="pelajar" />
          </div>

          {/* 3. Split Bill Teman */}
          <div id="pelajar-splitbill" className="bg-white rounded-2xl border border-indigo-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-indigo-700 font-bold">
              <Users className="w-5 h-5" />
              <h3>Split Bill Teman</h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-gray-600">Nama Tagihan</label>
                <input
                  type="text"
                  value={billTitle}
                  onChange={(e) => {
                    setBillTitle(e.target.value);
                    persistSplit(e.target.value, billTotal, members);
                  }}
                  className="w-full min-w-0 mt-1 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-xs"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-gray-600">Total (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={billTotal}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setBillTotal(v);
                    persistSplit(billTitle, v, members);
                  }}
                  className="w-full min-w-0 mt-1 px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="bg-indigo-50 rounded-xl p-3 text-center">
              <p className="text-xs text-indigo-600 font-semibold">{billTitle || 'Patungan'}</p>
              <p className="text-xl font-extrabold text-indigo-800">{formatRupiah(perPerson)} / orang</p>
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-xs">
                  <span className={`font-semibold ${m.paid ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                    {m.name} ({formatRupiah(perPerson)})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleMemberPaid(m.id)}
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        m.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-gray-300 text-gray-700'
                      }`}
                    >
                      {m.paid ? 'Lunas' : 'Belum'}
                    </button>
                    {members.length > 1 && (
                      <button type="button" onClick={() => removeMember(m.id)} className="text-gray-400 hover:text-red-600 p-0.5">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={addMember} className="flex gap-1.5 pt-1">
              <input
                type="text"
                placeholder="Tambah nama teman..."
                value={newMember}
                onChange={(e) => setNewMember(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white text-gray-900 border border-gray-300 rounded-xl"
                required
              />
              <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <ContextualLiteracyCard context="split_bill" mode="pelajar" />
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
