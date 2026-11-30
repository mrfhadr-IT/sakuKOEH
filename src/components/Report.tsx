'use client';

import React, { useMemo, useState } from 'react';
import { useDompetku } from '@/hooks/useDompetku';
import { buildMonthlyReport, type ReportTransactionInput } from '@/lib/finance/reports';
import { formatRupiah, getBulanTahun } from '@/lib/finance/format';
import { getCategoryConfig } from '@/lib/constants/categories';
import ExportButtons from '@/components/reports/export-buttons';
import ContextualLiteracyCard from '@/components/literacy/ContextualLiteracyCard';
import { BarChart3, TrendingUp, TrendingDown, Wallet, Calendar } from 'lucide-react';

export default function Report() {
  const { category, tx, cats, incCats, S } = useDompetku();
  const [selectedMonth, setSelectedMonth] = useState<string>(getBulanTahun());

  const catConfig = getCategoryConfig(category);

  const reportTransactions: ReportTransactionInput[] = useMemo(() => {
    return tx
      .filter((t) => !selectedMonth || t.d.startsWith(selectedMonth))
      .map((t) => {
        const isIncome = t.type === 'in';
        const catName = isIncome
          ? incCats.find((c) => c.id === t.c)?.n ?? t.c
          : cats.find((c) => c.id === t.c)?.n ?? t.c;
        return {
          id: t.id,
          type: isIncome ? 'income' : 'expense',
          amount: t.a,
          transactionDate: t.d,
          categoryName: catName,
          note: t.n,
        };
      });
  }, [tx, cats, incCats, selectedMonth]);

  const summary = useMemo(() => buildMonthlyReport(reportTransactions), [reportTransactions]);

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Laporan Mode {catConfig.label}
          </span>
          <h1 className="text-2xl font-extrabold text-gray-900">Laporan Keuangan</h1>
          <p className="text-sm text-gray-500">
            Analisis arus kas, proporsi kebutuhan vs keinginan, serta ekspor PDF & Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-gray-300 rounded-xl px-3 py-1.5">
            <Calendar className="w-4 h-4 text-gray-500" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-semibold bg-transparent border-0 p-0 focus:outline-none text-gray-900"
            />
          </div>
          <ExportButtons
            monthYear={selectedMonth || 'Semua'}
            categoryLabel={catConfig.label}
            summary={summary}
            transactions={reportTransactions}
          />
        </div>
      </div>

      {/* Ringkasan 3 Kartu */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-1">
            <span>Total Pemasukan</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600">{formatRupiah(summary.totalIncome)}</p>
          <p className="text-xs text-gray-400 mt-1">Saldo awal mode: {formatRupiah(S.alok)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-1">
            <span>Total Pengeluaran</span>
            <TrendingDown className="w-4 h-4 text-red-500" />
          </div>
          <p className="text-2xl font-extrabold text-red-600">{formatRupiah(summary.totalExpense)}</p>
          <p className="text-xs text-gray-400 mt-1">{reportTransactions.length} transaksi pada periode ini</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-500 mb-1">
            <span>Arus Kas Bersih</span>
            <Wallet className="w-4 h-4 text-gray-700" />
          </div>
          <p className={`text-2xl font-extrabold ${summary.netCashFlow >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
            {formatRupiah(summary.netCashFlow)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Pemasukan dikurangi pengeluaran</p>
        </div>
      </div>

      {/* Detail Breakdown */}
      <ContextualLiteracyCard
        context="laporan"
        mode={category}
        income={summary.totalIncome}
        expense={summary.totalExpense}
        savingRate={summary.totalIncome > 0 ? Math.max(0, Math.round(((summary.totalIncome - summary.totalExpense) / summary.totalIncome) * 100)) : 0}
      />

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pengeluaran per Kategori */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-gray-900">
            <BarChart3 className="w-5 h-5 text-emerald-600" />
            <h2>Pengeluaran per Kategori</h2>
          </div>

          {summary.expenseByCategory.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">
              Belum ada data pengeluaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.expenseByCategory.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-gray-800">{item.name}</span>
                    <span className="text-gray-600">
                      {formatRupiah(item.value)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${Math.min(100, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kebutuhan vs Keinginan & Riwayat Harian */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
            <h2 className="font-bold text-gray-900">Proporsi Kebutuhan vs Keinginan</h2>
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-emerald-700">
                Kebutuhan: {formatRupiah(summary.needsVsWants.needs)} ({summary.needsVsWants.needsPct}%)
              </span>
              <span className="text-amber-700">
                Keinginan: {formatRupiah(summary.needsVsWants.wants)} ({summary.needsVsWants.wantsPct}%)
              </span>
            </div>
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${summary.needsVsWants.needsPct}%` }}
              />
              <div
                className="h-full bg-amber-400"
                style={{ width: `${summary.needsVsWants.wantsPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-3">
            <h2 className="font-bold text-gray-900">Ringkasan Arus Kas Harian</h2>
            {summary.dailySeries.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">Belum ada aktivitas harian.</p>
            ) : (
              <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto">
                {summary.dailySeries.map((day) => (
                  <div key={day.fullDate} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-700">{day.fullDate}</span>
                    <div className="flex gap-3">
                      <span className="text-emerald-600 font-semibold">+{formatRupiah(day.income)}</span>
                      <span className="text-red-600 font-semibold">-{formatRupiah(day.expense)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
