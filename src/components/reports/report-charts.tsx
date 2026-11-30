'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type { DailyFlowPoint, CategoryBreakdownPoint } from '@/lib/finance/reports';
import { formatRupiah } from '@/lib/finance/format';

const COLORS = ['#059669', '#4F46E5', '#D97706', '#EC4899', '#0EA5E9', '#8B5CF6', '#10B981'];

interface Props {
  dailySeries: DailyFlowPoint[];
  expenseByCategory: CategoryBreakdownPoint[];
}

export default function ReportCharts({ dailySeries, expenseByCategory }: Props) {
  return (
    <div className="space-y-4">
      {/* Grafik Arus Kas Harian */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <h2 className="text-sm font-bold text-gray-900 mb-3">Grafik Pemasukan vs Pengeluaran</h2>
        {dailySeries.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">Belum ada data transaksi pada bulan ini.</p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySeries} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`} />
                <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                <Bar dataKey="income" name="Pemasukan" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Pengeluaran" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Grafik Komposisi Pengeluaran */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <h2 className="text-sm font-bold text-gray-900 mb-3">Pengeluaran per Kategori</h2>
        {expenseByCategory.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">Belum ada pengeluaran pada bulan ini.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expenseByCategory} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={35}>
                    {expenseByCategory.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-xs">
              {expenseByCategory.slice(0, 6).map((c, i) => (
                <li key={c.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="truncate text-gray-700">{c.name}</span>
                  </div>
                  <span className="font-semibold text-gray-900 flex-shrink-0">{formatRupiah(c.value)} ({c.pct}%)</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
