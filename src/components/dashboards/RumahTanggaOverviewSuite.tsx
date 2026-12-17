'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Category, IncCategory, Target, Transaction } from '@/hooks/useDompetku';
import type { HouseholdBill } from './RumahTanggaBillsSuite';
import { formatRupiah } from '@/lib/finance/format';
import {
  MotionCard,
  MotionStaggerGroup,
  MotionStaggerItem,
} from '@/components/ui/MotionPrimitives';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Download,
  Plus,
  ShieldCheck,
  Target as TargetIcon,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';

export interface HouseholdMember {
  id: string;
  name: string;
  role: string;
  badgeColor: string;
}

const DEFAULT_MEMBERS: HouseholdMember[] = [];

interface RumahTanggaOverviewSuiteProps {
  alok: number;
  cats: Category[];
  incCats: IncCategory[];
  tx: Transaction[];
  targets: Target[];
  todayKey: string;
  bills: HouseholdBill[];
  emergencySaved: number;
  emergencyTarget: number;
  onAddTransaction: (type: 'in' | 'out', name: string, amount: number, categoryId: string, date: string) => void;
  onOpenCalendarTab: () => void;
  onOpenDaruratTab: () => void;
  externalExpenseModalOpen?: boolean;
  onExternalExpenseModalClose?: () => void;
}

export default function RumahTanggaOverviewSuite({
  alok,
  cats,
  incCats,
  tx,
  targets,
  todayKey,
  bills,
  emergencySaved,
  emergencyTarget,
  onAddTransaction,
  onOpenCalendarTab,
  onOpenDaruratTab,
  externalExpenseModalOpen,
  onExternalExpenseModalClose,
}: RumahTanggaOverviewSuiteProps) {
  const [members, setMembers] = useState<HouseholdMember[]>(DEFAULT_MEMBERS);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Anggota');
  const [catFilter, setCatFilter] = useState('');

  // Modal Catat Pengeluaran Rumah Tangga
  const [internalExpModal, setInternalExpModal] = useState(false);
  const showExpModal = externalExpenseModalOpen ?? internalExpModal;
  const setShowExpModal = (v: boolean) => {
    setInternalExpModal(v);
    if (!v) onExternalExpenseModalClose?.();
  };
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCat, setExpCat] = useState(cats[0]?.id || 'dapur');
  const [expMember, setExpMember] = useState('Ibu');
  const [expWallet, setExpWallet] = useState('Dompet Bersama');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sakukita.keluarga.members');
      if (saved) setMembers(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveMembers = (next: HouseholdMember[]) => {
    setMembers(next);
    localStorage.setItem('sakukita.keluarga.members', JSON.stringify(next));
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    saveMembers([
      ...members,
      {
        id: `m-${Date.now()}`,
        name: newMemberName.trim(),
        role: newMemberRole.trim() || 'Anggota',
        badgeColor: 'bg-indigo-600 text-white',
      },
    ]);
    setNewMemberName('');
    setNewMemberRole('Anggota');
    setShowAddMember(false);
  };

  const handleDeleteMember = (id: string) => {
    if (members.length <= 1) return;
    saveMembers(members.filter((m) => m.id !== id));
  };

  // ── Perhitungan KPI Keuangan Rumah Tangga ──
  const totalIn = useMemo(
    () => tx.filter((t) => t.type === 'in').reduce((s, t) => s + t.a, 0),
    [tx]
  );
  const totalOut = useMemo(
    () => tx.filter((t) => t.type === 'out').reduce((s, t) => s + t.a, 0),
    [tx]
  );
  const totalSaldo = alok + totalIn - totalOut;
  const totalPagu = useMemo(() => cats.reduce((s, c) => s + (c.b || 0), 0), [cats]);
  const usedPaguPct = totalPagu > 0 ? Math.round((totalOut / totalPagu) * 1000) / 10 : 0;
  const remainingFreeBudget = Math.max(0, totalPagu - totalOut);

  // ── Distribusi Anggaran per Kategori ──
  const categoryStats = useMemo(() => {
    return cats.map((c) => {
      const spent = tx
        .filter((t) => t.type === 'out' && t.c === c.id)
        .reduce((s, t) => s + t.a, 0);
      const pct = c.b > 0 ? Math.min(100, Math.round((spent / c.b) * 100)) : 0;
      return { ...c, spent, pct };
    });
  }, [cats, tx]);

  // ── Tagihan Belum Dibayar ──
  const unpaidBillsCount = useMemo(() => bills.filter((b) => !b.paid).length, [bills]);

  // ── Riwayat Transaksi & Aktivitas Terkini ──
  const sortedTx = useMemo(
    () => [...tx].sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    [tx]
  );

  const filteredTx = useMemo(() => {
    if (!catFilter) return sortedTx.slice(0, 8);
    return sortedTx.filter((t) => t.c === catFilter).slice(0, 8);
  }, [sortedTx, catFilter]);

  const emergencyPct =
    emergencyTarget > 0 ? Math.min(100, Math.round((emergencySaved / emergencyTarget) * 100)) : 0;

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expDesc.trim() || amt <= 0) return;
    onAddTransaction(
      'out',
      `${expDesc.trim()} [${expMember} • ${expWallet}]`,
      amt,
      expCat || cats[0]?.id || 'dapur',
      todayKey
    );
    setExpDesc('');
    setExpAmount('');
    setShowExpModal(false);
  };

  const parseMeta = (note: string) => {
    const match = note.match(/\[([^\]]+)\]$/);
    if (!match) return { cleanNote: note, member: members[0]?.name || 'Admin', wallet: 'Kas Rumah Tangga' };
    const parts = match[1].split('•').map((s) => s.trim());
    return {
      cleanNote: note.replace(/\s*\[[^\]]+\]$/, ''),
      member: parts[0] || 'Admin',
      wallet: parts[1] || 'Kas Rumah Tangga',
    };
  };

  return (
    <div className="space-y-5">
      {/* 1. 4 Kartu KPI Rumah Tangga */}
      <MotionStaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-1.5 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Total Saldo Rumah Tangga</span>
              <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 inline-flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(totalSaldo)}</p>
            <p className="text-[11px] text-slate-500">Akun Gabungan &amp; Operasional</p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-1.5 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Pemasukan Bulan Ini</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-[#10B981] inline-flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-[#10B981] tabular-nums">{formatRupiah(totalIn)}</p>
            <p className="text-[11px] text-slate-500">Gaji &amp; sumber pendapatan bersama</p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-1.5 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Pengeluaran Terpakai</span>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 inline-flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(totalOut)}</p>
            <p className={`text-[11px] font-semibold tabular-nums ${usedPaguPct <= 85 ? 'text-[#10B981]' : 'text-red-600'}`}>
              Terpakai {usedPaguPct}% dari pagu
            </p>
          </MotionCard>
        </MotionStaggerItem>

        <MotionStaggerItem>
          <MotionCard className="p-4 space-y-1.5 h-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
              <span>Sisa Anggaran Bebas</span>
              <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 inline-flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(remainingFreeBudget)}</p>
            <p className="text-[11px] text-slate-500">Siap dialokasikan ke dana darurat</p>
          </MotionCard>
        </MotionStaggerItem>
      </MotionStaggerGroup>

      {/* 2. Anggota Rumah Tangga Aktif */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="text-xs font-extrabold text-gray-900">Anggota Rumah Tangga Aktif</h3>
              <p className="text-[11px] text-gray-500">Pengeluaran bersama tersinkron untuk seluruh anggota</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold ${m.badgeColor}`}>
                  {m.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="font-bold text-gray-900 leading-none">{m.name}</p>
                  <p className="text-[10px] text-gray-500">{m.role}</p>
                </div>
                {members.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(m.id)}
                    className="text-gray-400 hover:text-red-600 ml-1"
                    title="Hapus anggota"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => setShowAddMember((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800"
            >
              <UserPlus className="w-3.5 h-3.5" /> Tambah Anggota
            </button>
          </div>
        </div>

        {showAddMember && (
          <form onSubmit={handleAddMember} className="pt-2 border-t border-gray-100 flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              placeholder="Nama anggota (mis. Kakak / Nenek)"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              className="flex-1 min-w-[160px] px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
              required
            />
            <input
              type="text"
              placeholder="Peran (mis. Belanja Dapur)"
              value={newMemberRole}
              onChange={(e) => setNewMemberRole(e.target.value)}
              className="w-44 px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
            />
            <button type="submit" className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl">
              Simpan
            </button>
          </form>
        )}
      </div>

      {/* 3. Grid Utama: Kiri (Distribusi Anggaran + Tabungan Impian) | Kanan (Kalender Ringkas + Aktivitas Terkini) */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* Distribusi Anggaran Rumah Tangga */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Distribusi Anggaran Rumah Tangga</h3>
                <p className="text-xs text-gray-500">Realisasi pengeluaran per kategori vs pagu bulanan</p>
              </div>
              <Link
                href="/budget"
                className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full hover:underline"
              >
                Total Pagu: {formatRupiah(totalPagu)}
              </Link>
            </div>

            <div className="space-y-3">
              {categoryStats.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-gray-800">
                      {c.ic} {c.n}
                    </span>
                    <span className="text-gray-600">
                      <strong className="text-gray-900">{formatRupiah(c.spent)}</strong> / {formatRupiah(c.b)}{' '}
                      <span className={`font-bold ${c.pct >= 90 ? 'text-red-600' : 'text-emerald-700'}`}>
                        ({c.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${c.pct}%`,
                        backgroundColor: c.pct >= 90 ? '#DC2626' : c.c || '#D97706',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tabungan Impian & Cadangan Bersama */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Tabungan Impian &amp; Cadangan Bersama</h3>
                <p className="text-xs text-gray-500">Prioritas perlindungan masa depan &amp; tujuan rumah tangga</p>
              </div>
              <Link
                href="/target"
                className="text-xs font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Tujuan
              </Link>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              {/* Dana Darurat Card */}
              <button
                type="button"
                onClick={onOpenDaruratTab}
                className="text-left p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 hover:border-amber-400 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  <span className="text-xs font-extrabold text-amber-800">{emergencyPct}%</span>
                </div>
                <p className="text-xs font-extrabold text-gray-900">Dana Darurat Rumah Tangga</p>
                <div className="w-full h-1.5 rounded-full bg-amber-100 overflow-hidden">
                  <div className="h-full bg-amber-600 rounded-full" style={{ width: `${emergencyPct}%` }} />
                </div>
                <p className="text-[11px] text-gray-600">
                  <strong className="text-gray-900">{formatRupiah(emergencySaved)}</strong> dari {formatRupiah(emergencyTarget)}
                </p>
              </button>

              {targets.slice(0, 2).map((t, idx) => {
                const pct = t.t > 0 ? Math.min(100, Math.round((t.v / t.t) * 100)) : 0;
                return (
                  <Link
                    key={idx}
                    href="/target"
                    className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 hover:border-amber-300 transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <TargetIcon className="w-4 h-4 text-emerald-700" />
                      <span className="text-xs font-extrabold text-emerald-700">{pct}%</span>
                    </div>
                    <p className="text-xs font-extrabold text-gray-900 truncate">{t.n}</p>
                    <div className="w-full h-1.5 rounded-full bg-gray-200 overflow-hidden">
                      <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[11px] text-gray-600">
                      <strong className="text-gray-900">{formatRupiah(t.v)}</strong> dari {formatRupiah(t.t)}
                    </p>
                  </Link>
                );
              })}

              {targets.length === 0 && (
                <Link
                  href="/target"
                  className="sm:col-span-2 p-4 rounded-xl border border-dashed border-gray-300 flex flex-col items-center justify-center text-center text-xs text-gray-500 hover:bg-gray-50"
                >
                  <TargetIcon className="w-5 h-5 text-gray-400 mb-1" />
                  <span className="font-bold text-gray-700">Buat Target Tabungan Rumah Tangga</span>
                  <span className="text-[11px]">Simulasikan dana pendidikan, renovasi, atau liburan</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Kalender Tagihan Ringkas & Aktivitas Terkini */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
                <CalendarDays className="w-4 h-4 text-amber-600" />
                <h3>Kalender Tagihan</h3>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${unpaidBillsCount > 0 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                {unpaidBillsCount > 0 ? `${unpaidBillsCount} Belum Bayar` : 'Semua Lunas'}
              </span>
            </div>

            <div className="space-y-2">
              {bills.slice(0, 4).map((b) => (
                <div key={b.id} className="p-2.5 rounded-xl bg-gray-50 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">{b.name}</p>
                    <p className="text-[11px] text-gray-500">Jatuh Tempo: Tgl {b.dueDay}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-extrabold text-gray-900">{formatRupiah(b.amount)}</p>
                    <span className={`text-[10px] font-bold ${b.paid ? 'text-emerald-700' : 'text-red-600'}`}>
                      {b.paid ? 'Lunas' : 'Menunggu'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenCalendarTab}
              className="w-full py-2 px-3 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold"
            >
              Buka Kalender &amp; Bayar Tagihan
            </button>
          </div>

          {/* Aktivitas Terkini */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold text-gray-900">Aktivitas Terkini</h3>
            {sortedTx.length === 0 ? (
              <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl text-center">
                Belum ada aktivitas transaksi rumah tangga.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sortedTx.slice(0, 4).map((t) => {
                  const meta = parseMeta(t.n);
                  return (
                    <div key={t.id} className="flex items-start gap-2.5 text-xs">
                      <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-extrabold flex items-center justify-center text-[10px] flex-shrink-0">
                        {meta.member.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-gray-900 font-semibold leading-snug">
                          <strong>{meta.member}</strong> mencatat{' '}
                          <span className="font-bold">{meta.cleanNote}</span> ({formatRupiah(t.a)})
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {t.d} • {meta.wallet}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Riwayat Transaksi Keuangan Rumah Tangga */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Riwayat Transaksi Keuangan Rumah Tangga</h3>
            <p className="text-xs text-gray-500">Catatan pengeluaran &amp; pemasukan bersama yang terverifikasi</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            >
              <option value="">Semua Kategori</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ic} {c.n}
                </option>
              ))}
              {incCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ic} {c.n}
                </option>
              ))}
            </select>
            <Link
              href="/laporan"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 font-bold text-gray-800"
            >
              <Download className="w-3.5 h-3.5" /> Ekspor Laporan
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase">
                <th className="py-2.5 pr-3">Deskripsi Belanja / Keperluan</th>
                <th className="py-2.5 pr-3">Dicatat Oleh</th>
                <th className="py-2.5 pr-3">Kategori</th>
                <th className="py-2.5 pr-3">Tanggal</th>
                <th className="py-2.5 pr-3">Nominal</th>
                <th className="py-2.5">Sumber Dompet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-gray-500">
                    Belum ada transaksi. Klik &ldquo;+ Catat Pengeluaran Rumah Tangga&rdquo; untuk memulai.
                  </td>
                </tr>
              ) : (
                filteredTx.map((t) => {
                  const meta = parseMeta(t.n);
                  const cat =
                    t.type === 'in'
                      ? incCats.find((c) => c.id === t.c)
                      : cats.find((c) => c.id === t.c);
                  return (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-3 font-bold text-gray-900">{meta.cleanNote}</td>
                      <td className="py-2.5 pr-3 text-gray-700 font-medium">{meta.member}</td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                          {cat?.n || t.c}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-gray-600">{t.d}</td>
                      <td className={`py-2.5 pr-3 font-extrabold ${t.type === 'in' ? 'text-emerald-700' : 'text-red-600'}`}>
                        {t.type === 'in' ? '+' : '-'}
                        {formatRupiah(t.a)}
                      </td>
                      <td className="py-2.5 text-gray-600">{meta.wallet}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Catat Pengeluaran Rumah Tangga */}
      {showExpModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Catat Pengeluaran Rumah Tangga</h3>
              <button type="button" onClick={() => setShowExpModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Keperluan / Deskripsi</label>
                <input
                  type="text"
                  placeholder="mis. Belanja Sayur & Daging Mingguan"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min="1"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Kategori</label>
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ic} {c.n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Dicatat Oleh</label>
                  <select
                    value={expMember}
                    onChange={(e) => setExpMember(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Sumber Dompet</label>
                  <select
                    value={expWallet}
                    onChange={(e) => setExpWallet(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    <option value="Dompet Bersama">Dompet Bersama</option>
                    <option value="Rekening Kas Rumah">Rekening Kas Rumah</option>
                    <option value="Dompet Tunai">Dompet Tunai</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl"
              >
                Simpan Pengeluaran
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
