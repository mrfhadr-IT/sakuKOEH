'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Category, IncCategory, Target, Transaction } from '@/hooks/useDompetku';
import type { DailyLimitResult } from '@/lib/finance/daily-limit';
import type { RadarSignal } from '@/lib/finance/cost-radar';
import { formatRupiah } from '@/lib/finance/format';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Plus,
  Radar,
  Search,
  Target as TargetIcon,
  Wallet,
  X,
} from 'lucide-react';

interface PelajarStitchSuiteProps {
  currentBalance: number;
  incomeMonth: number;
  expenseMonth: number;
  spentToday: number;
  allowanceDay: number;
  dailyLimit: DailyLimitResult;
  radarSignals: RadarSignal[];
  cats: Category[];
  incCats: IncCategory[];
  tx: Transaction[];
  targets: Target[];
  todayKey: string;
  onAddTransaction: (type: 'in' | 'out', name: string, amount: number, categoryId: string, date: string) => void;
  onOpenRadarTab: () => void;
  externalTxModalOpen?: boolean;
  onExternalTxModalClose?: () => void;
}

export default function PelajarStitchSuite({
  currentBalance,
  incomeMonth,
  expenseMonth,
  spentToday,
  allowanceDay,
  dailyLimit,
  radarSignals,
  cats,
  incCats,
  tx,
  targets,
  todayKey,
  onAddTransaction,
  onOpenRadarTab,
  externalTxModalOpen,
  onExternalTxModalClose,
}: PelajarStitchSuiteProps) {
  const [chartRange, setChartRange] = useState<'7 Hari' | '30 Hari' | 'Semester Ini'>('Semester Ini');
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [txPage, setTxPage] = useState(1);

  const [internalTxModal, setInternalTxModal] = useState(false);
  const showTxModal = externalTxModalOpen ?? internalTxModal;
  const setShowTxModal = (v: boolean) => {
    setInternalTxModal(v);
    if (!v) onExternalTxModalClose?.();
  };
  const [txType, setTxType] = useState<'in' | 'out'>('out');
  const [txName, setTxName] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCat, setTxCat] = useState(cats[0]?.id || 'makan');

  const totalBudget = useMemo(() => cats.reduce((s, c) => s + (c.b || 0), 0), [cats]);
  const sisaAnggaran = Math.max(0, totalBudget - expenseMonth);
  const expenseRatioPct =
    incomeMonth > 0 ? Math.round((expenseMonth / incomeMonth) * 1000) / 10 : 0;
  const savingRatioPct =
    incomeMonth > 0 ? Math.max(0, Math.round(((incomeMonth - expenseMonth) / incomeMonth) * 1000) / 10) : 0;

  // ── Grafik Arus Keuangan (Pemasukan vs Pengeluaran) ──
  const chartSeries = useMemo(() => {
    const byPeriod = new Map<string, { inAmt: number; outAmt: number }>();
    for (const t of tx) {
      const key = chartRange === 'Semester Ini' ? t.d.slice(0, 7) : t.d;
      const cur = byPeriod.get(key) || { inAmt: 0, outAmt: 0 };
      if (t.type === 'in') cur.inAmt += t.a;
      else cur.outAmt += t.a;
      byPeriod.set(key, cur);
    }
    const sorted = Array.from(byPeriod.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const slice = sorted.slice(chartRange === '7 Hari' ? -7 : chartRange === '30 Hari' ? -10 : -6);
    if (slice.length === 0) {
      return [{ label: 'Bulan Ini', inAmt: incomeMonth, outAmt: expenseMonth }];
    }
    return slice.map(([k, v]) => ({
      label: chartRange === 'Semester Ini' ? k : k.slice(5),
      inAmt: v.inAmt,
      outAmt: v.outAmt,
    }));
  }, [tx, chartRange, incomeMonth, expenseMonth]);

  const maxChartVal = Math.max(
    1,
    ...chartSeries.flatMap((s) => [s.inAmt, s.outAmt])
  );

  const todayUsedPct =
    dailyLimit.batasHarian > 0
      ? Math.min(100, Math.round((spentToday / dailyLimit.batasHarian) * 1000) / 10)
      : 0;
  const todayRemaining = Math.max(0, dailyLimit.batasHarian - spentToday);

  // ── Realisasi Pos Anggaran ──
  const categoryStats = useMemo(() => {
    return cats.map((c) => {
      const spent = tx
        .filter((t) => t.type === 'out' && t.c === c.id)
        .reduce((s, t) => s + t.a, 0);
      const pct = c.b > 0 ? Math.min(100, Math.round((spent / c.b) * 100)) : 0;
      return { ...c, spent, pct };
    });
  }, [cats, tx]);

  // ── Riwayat Transaksi Terbaru ──
  const filteredTx = useMemo(() => {
    const q = txSearch.toLowerCase().trim();
    return [...tx]
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .filter((t) => {
        if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
        if (!q) return true;
        return t.n.toLowerCase().includes(q) || t.c.toLowerCase().includes(q);
      });
  }, [tx, txSearch, txTypeFilter]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredTx.length / pageSize));
  const pagedTx = filteredTx.slice((txPage - 1) * pageSize, txPage * pageSize);

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!txName.trim() || amt <= 0) return;
    onAddTransaction(
      txType,
      txName.trim(),
      amt,
      txCat || (txType === 'in' ? incCats[0]?.id || 'kiriman' : cats[0]?.id || 'makan'),
      todayKey
    );
    setTxName('');
    setTxAmount('');
    setShowTxModal(false);
    setTxPage(1);
  };

  return (
    <div className="space-y-5">
      {/* 1. 4 Kartu KPI Pelajar / Mahasiswa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Total Saldo Aktif</span>
            <Wallet className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(currentBalance)}</p>
          <p className="text-[11px] text-gray-500">Rekening &amp; Dompet Digital</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Pemasukan Bulan Ini</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-emerald-700">{formatRupiah(incomeMonth)}</p>
          <p className="text-[11px] text-gray-500">Uang saku, kiriman &amp; beasiswa</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Pengeluaran Bulan Ini</span>
            <ArrowUpRight className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(expenseMonth)}</p>
          <p className="text-[11px] text-indigo-700 font-semibold">
            {expenseRatioPct}% dari total pemasukan
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase">
            <span>Sisa Anggaran</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-gray-900">{formatRupiah(sisaAnggaran)}</p>
          <p className="text-[11px] text-emerald-700 font-semibold">
            {sisaAnggaran > 0 ? 'Aman terkendali hingga akhir bulan' : 'Perlu penghematan'}
          </p>
        </div>
      </div>

      {/* 2. Grid 2 Kolom: Arus Keuangan + Cost Radar | Batas Harian + Target Tabungan */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* Arus Keuangan */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">Arus Keuangan Pelajar</h3>
                <p className="text-xs text-gray-500">Komparasi pemasukan vs pengeluaran riil</p>
              </div>
              <div className="bg-gray-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold">
                {(['7 Hari', '30 Hari', 'Semester Ini'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setChartRange(r)}
                    className={`px-2.5 py-1 rounded-lg ${
                      chartRange === r ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-gray-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600 inline-block" />
                  Pemasukan: <strong>{formatRupiah(incomeMonth)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-gray-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-indigo-200 inline-block" />
                  Pengeluaran: <strong>{formatRupiah(expenseMonth)}</strong>
                </span>
              </div>
              <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                Rasio Tabungan: {savingRatioPct}%
              </span>
            </div>

            <div className="h-44 pt-4 pb-2 flex items-end gap-3 border-b border-gray-100">
              {chartSeries.map((s, idx) => {
                const inH = Math.max(6, Math.round((s.inAmt / maxChartVal) * 100));
                const outH = Math.max(6, Math.round((s.outAmt / maxChartVal) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                    <div className="flex items-end gap-1 h-full w-full justify-center">
                      <div
                        className="w-4 sm:w-5 rounded-t-md bg-indigo-600 transition-all"
                        style={{ height: `${inH}%` }}
                        title={`Pemasukan ${s.label}: ${formatRupiah(s.inAmt)}`}
                      />
                      <div
                        className="w-4 sm:w-5 rounded-t-md bg-indigo-200 transition-all"
                        style={{ height: `${outH}%` }}
                        title={`Pengeluaran ${s.label}: ${formatRupiah(s.outAmt)}`}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-gray-500">{s.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
              <span>Pantau terus pengeluaran jajan agar target tabungan tetap aman.</span>
              <Link href="/laporan" className="font-bold text-indigo-700 hover:underline inline-flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> Unduh Rekap PDF
              </Link>
            </div>
          </div>

          {/* Cost Radar Ringkas */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                <Radar className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-indigo-900 uppercase">Cost Radar Pelajar</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${radarSignals.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                    {radarSignals.length > 0 ? `${radarSignals.length} Peringatan` : 'Aman'}
                  </span>
                </div>
                <p className="text-xs text-indigo-900">
                  {radarSignals.length > 0
                    ? radarSignals[0].message
                    : 'Belum ada kebocoran pengeluaran. Cek rekomendasi resep & tempat makan hemat sesuai sisa harian Anda.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenRadarTab}
              className="px-3.5 py-2 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-xs font-bold text-indigo-700 inline-flex items-center gap-1 flex-shrink-0"
            >
              Lihat Detail &amp; Menu Hemat <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Kolom Kanan: Batas Belanja Harian & Target Tabungan */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900">Batas Belanja Harian</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                {dailyLimit.statusLabel}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-50 flex items-center justify-between">
              <span className="text-gray-600">Siklus Kiriman Uang Saku</span>
              <span className="font-bold text-gray-900">Tgl {allowanceDay}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Sisa Hari Siklus</span>
              <span className="font-bold text-gray-900">{dailyLimit.sisaHari} Hari lagi</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Rekomendasi Aman Harian</span>
              <span className="text-base font-extrabold text-indigo-700">
                {formatRupiah(dailyLimit.batasHarian)} / hari
              </span>
            </div>
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[11px] text-gray-600">
                <span>Terpakai hari ini</span>
                <span className="font-bold text-gray-900">
                  {formatRupiah(spentToday)} / {formatRupiah(dailyLimit.batasHarian)}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${todayUsedPct >= 90 ? 'bg-red-500' : 'bg-indigo-600'}`}
                  style={{ width: `${todayUsedPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-gray-500">
                <span>{todayUsedPct}% terpakai</span>
                <span className="font-semibold text-emerald-700">Sisa: {formatRupiah(todayRemaining)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900">Target Tabungan</h3>
              <Link href="/target" className="text-xs font-bold text-indigo-700 hover:underline">
                Kelola
              </Link>
            </div>
            {targets.length === 0 ? (
              <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl text-center">
                Belum ada target tabungan. Buat target di halaman Target Menabung.
              </p>
            ) : (
              <div className="space-y-2.5">
                {targets.slice(0, 3).map((t, idx) => {
                  const pct = t.t > 0 ? Math.min(100, Math.round((t.v / t.t) * 100)) : 0;
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-gray-50 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-gray-900 truncate">{t.n}</span>
                        <span className="font-extrabold text-indigo-700">{pct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-gray-200 overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-[11px] text-gray-500">
                        <span>{formatRupiah(t.v)}</span>
                        <span>Target: {formatRupiah(t.t)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              href="/target"
              className="w-full py-2 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800 flex items-center justify-center gap-1"
            >
              <TargetIcon className="w-3.5 h-3.5" /> Tambah Impian Baru
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Realisasi Pos Anggaran Pelajar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Realisasi Pos Anggaran Pelajar</h3>
            <p className="text-xs text-gray-500">Monitoring kuota belanja bulanan per kategori</p>
          </div>
          <Link href="/budget" className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full hover:underline">
            Total Anggaran: {formatRupiah(totalBudget)}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {categoryStats.map((c) => (
            <div key={c.id} className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/50 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-lg">{c.ic}</span>
                <span className={`font-extrabold ${c.pct >= 90 ? 'text-red-600' : 'text-indigo-700'}`}>
                  {c.pct}%
                </span>
              </div>
              <div>
                <p className="font-bold text-gray-900 truncate">{c.n}</p>
                <p className="text-[11px] text-gray-500 truncate">{c.s}</p>
              </div>
              <div className="w-full h-1.5 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${c.pct}%`, backgroundColor: c.pct >= 90 ? '#DC2626' : c.c || '#4F46E5' }}
                />
              </div>
              <p className="text-[11px] text-gray-600">
                <strong className="text-gray-900">{formatRupiah(c.spent)}</strong> / {formatRupiah(c.b)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Riwayat Transaksi Terbaru */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Riwayat Transaksi Terbaru</h3>
            <p className="text-xs text-gray-500">Log transaksi keuangan pelajar yang tercatat otomatis</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => {
                  setTxSearch(e.target.value);
                  setTxPage(1);
                }}
                placeholder="Cari transaksi..."
                className="pl-8 pr-3 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl"
              />
            </div>
            <select
              value={txTypeFilter}
              onChange={(e) => {
                setTxTypeFilter(e.target.value as 'all' | 'in' | 'out');
                setTxPage(1);
              }}
              className="px-2.5 py-1.5 bg-white text-gray-900 border border-gray-300 rounded-xl font-medium"
            >
              <option value="all">Semua</option>
              <option value="out">Pengeluaran</option>
              <option value="in">Pemasukan</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-[10px] font-bold text-gray-500 uppercase">
                <th className="py-2.5 pr-3">Transaksi &amp; Keterangan</th>
                <th className="py-2.5 pr-3">Kategori</th>
                <th className="py-2.5 pr-3">Tanggal</th>
                <th className="py-2.5 pr-3">Nominal</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagedTx.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-500">
                    Belum ada transaksi tercatat. Klik &ldquo;+ Tambah Transaksi&rdquo;.
                  </td>
                </tr>
              ) : (
                pagedTx.map((t) => {
                  const cat =
                    t.type === 'in'
                      ? incCats.find((c) => c.id === t.c)
                      : cats.find((c) => c.id === t.c);
                  return (
                    <tr key={t.id} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-3 font-bold text-gray-900">{t.n}</td>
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
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                          • Berhasil
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
          <span>
            Menampilkan {pagedTx.length} dari {filteredTx.length} transaksi
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={txPage <= 1}
              onClick={() => setTxPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 border border-gray-300 rounded-lg disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="px-2 font-semibold text-gray-700">
              Hal {txPage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={txPage >= totalPages}
              onClick={() => setTxPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 border border-gray-300 rounded-lg disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah Transaksi Pelajar */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">Catat Transaksi Pelajar</h3>
              <button type="button" onClick={() => setShowTxModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTx} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('out');
                    setTxCat(cats[0]?.id || 'makan');
                  }}
                  className={`py-2 rounded-xl font-bold border ${
                    txType === 'out' ? 'bg-red-50 border-red-300 text-red-700' : 'border-gray-200 text-gray-600'
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('in');
                    setTxCat(incCats[0]?.id || 'kiriman');
                  }}
                  className={`py-2 rounded-xl font-bold border ${
                    txType === 'in' ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'border-gray-200 text-gray-600'
                  }`}
                >
                  Pemasukan
                </button>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  placeholder="mis. Makan Siang Warteg / Kiriman Orang Tua"
                  value={txName}
                  onChange={(e) => setTxName(e.target.value)}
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
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Kategori</label>
                  <select
                    value={txCat}
                    onChange={(e) => setTxCat(e.target.value)}
                    className="w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-xl"
                  >
                    {(txType === 'in' ? incCats : cats).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ic} {c.n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" /> Simpan Transaksi
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
