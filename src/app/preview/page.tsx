import Link from 'next/link';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig, ALL_CATEGORIES } from '@/lib/constants/categories';
import { formatRupiah } from '@/lib/finance/format';
import { hitungBatasHarian } from '@/lib/finance/daily-limit';
import { hitungSppStatus } from '@/lib/finance/spp-reminder';
import { analyzeCostRadar } from '@/lib/finance/cost-radar';
import { TrendingUp, GraduationCap, Home, LayoutDashboard, ArrowLeftRight, Wallet, Target, BarChart3 } from 'lucide-react';

export const dynamic = 'force-dynamic';

const CATEGORY_ICONS: Record<AppCategory, React.ReactNode> = {
  umkm: <TrendingUp className="w-4 h-4" />,
  pelajar: <GraduationCap className="w-4 h-4" />,
  keluarga: <Home className="w-4 h-4" />,
};

export default async function PreviewDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const rawMode = params.mode;
  const activeCategory: AppCategory =
    rawMode === 'pelajar' || rawMode === 'keluarga' ? rawMode : 'umkm';
  const config = getCategoryConfig(activeCategory);

  // Data contoh khusus mode preview lokal (dev-only)
  const devData = getDevPreviewData(activeCategory);

  return (
    <div data-category={activeCategory} className="min-h-screen bg-gray-50 pb-24 md:pb-10">
      {/* Header Preview */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link href="/" className="text-base font-extrabold text-gray-900 mr-1">💰 sakuKOEH</Link>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full ${config.accentLightBg} ${config.accentTextColor}`}>
              {CATEGORY_ICONS[activeCategory]} {config.label}
            </span>
          </div>

          {/* Pengalih Mode Preview */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
            {ALL_CATEGORIES.map((cat) => {
              const c = getCategoryConfig(cat);
              const active = cat === activeCategory;
              return (
                <Link
                  key={cat}
                  href={`/preview?mode=${cat}`}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${active ? `bg-white ${c.accentTextColor} shadow-sm` : 'text-gray-500 hover:text-gray-800'}`}
                >
                  {c.label}
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        {/* Banner Info Preview */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-800 flex items-center justify-between gap-2">
          <span>👀 <strong>Mode Preview Lokal</strong> — Menampilkan data contoh untuk melihat tampilan dashboard tanpa login.</span>
          <Link href="/daftar" className="font-semibold underline flex-shrink-0">Daftar</Link>
        </div>

        {/* Pengingat Harian */}
        <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-2.5 text-xs text-blue-700 flex items-center justify-between">
          <span>🔔 Pengingat Harian: Anda belum mencatat transaksi hari ini.</span>
          <span className="font-semibold">Ketuk +</span>
        </div>

        {/* Kartu Saldo Utama */}
        <div className={`rounded-2xl p-5 text-white ${activeCategory === 'umkm' ? 'bg-gradient-to-r from-emerald-600 to-emerald-700' : activeCategory === 'pelajar' ? 'bg-gradient-to-r from-indigo-600 to-indigo-700' : 'bg-gradient-to-r from-amber-500 to-amber-600'}`}>
          <p className="text-sm opacity-90 mb-1">{devData.heroLabel}</p>
          <p className="text-3xl font-extrabold">{formatRupiah(devData.balance)}</p>
          <p className="text-xs opacity-80 mt-1">{devData.heroSub}</p>
        </div>

        {/* Metrik & Fitur Khas per Kategori */}
        {activeCategory === 'umkm' && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <MetricCard label="Pemasukan" value={formatRupiah(devData.income)} color="text-emerald-600" />
              <MetricCard label="Pengeluaran" value={formatRupiah(devData.expense)} color="text-red-500" />
              <MetricCard label="Estimasi Laba" value={formatRupiah(devData.income - devData.expense)} color="text-blue-600" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <PreviewTile title="📦 Hitung HPP & BEP" desc="3 produk terdaftar" />
              <PreviewTile title="📊 Stok Bahan" desc="1 bahan stok menipis" />
              <PreviewTile title="🧾 Utang & Piutang" desc="Piutang Rp 850.000" />
              <PreviewTile title="📈 Laporan & Ekspor" desc="Grafik, PDF & Excel" />
              <PreviewTile title="🎯 Target Tabungan" desc="Mesin Kopi (65%)" />
              <PreviewTile title="🧮 Anggaran" desc="Batas biaya bulanan" />
            </div>
          </>
        )}

        {activeCategory === 'pelajar' && (
          <>
            <div className="rounded-xl p-4 bg-amber-50 text-amber-800">
              <div className="flex items-center justify-between mb-0.5">
                <p className="text-sm font-semibold">Batas Harian: {formatRupiah(devData.dailyLimit.batasHarian)}</p>
                <span className="text-xs font-medium">Hari ini: {formatRupiah(28_000)}</span>
              </div>
              <p className="text-xs">{devData.dailyLimit.pesanStatus}</p>
            </div>
            {devData.signals.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-100 p-4">
                <p className="font-semibold text-sm text-gray-800 mb-2">⚡ Cost Radar — Peringatan</p>
                <div className="space-y-2">
                  {devData.signals.map((s, idx) => (
                    <div key={idx} className={`text-xs rounded-lg px-3 py-2 ${s.severity === 'danger' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                      {s.message}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Pemasukan" value={formatRupiah(devData.income)} color="text-indigo-600" />
              <MetricCard label="Pengeluaran" value={formatRupiah(devData.expense)} color="text-red-500" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <PreviewTile title="⚡ Cost Radar" desc="Deteksi bocor" />
              <PreviewTile title="📱 Langganan" desc="Spotify & Paket Data" />
              <PreviewTile title="🎯 Target Tabungan" desc="Laptop Baru (40%)" />
              <PreviewTile title="📈 Laporan" desc="Kebutuhan vs Keinginan" />
            </div>
          </>
        )}

        {activeCategory === 'keluarga' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Pemasukan" value={formatRupiah(devData.income)} color="text-emerald-600" />
              <MetricCard label="Pengeluaran" value={formatRupiah(devData.expense)} color="text-red-500" />
            </div>
            <div className="bg-white rounded-xl border border-orange-100 p-4">
              <p className="font-semibold text-sm text-gray-800 mb-2">📋 SPP Perlu Perhatian</p>
              <div className="space-y-2">
                {devData.sppStatuses.map((s) => (
                  <div key={s.childId} className={`flex items-center justify-between text-xs rounded-lg px-3 py-2 ${s.status === 'terlambat' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    <span>{s.pesanReminder}</span>
                    <span className="font-semibold">{formatRupiah(s.sppAmount)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <PreviewTile title="📋 Reminder SPP" desc="2 anak terdaftar" />
              <PreviewTile title="🗓️ Tagihan Rutin" desc="PLN, PDAM, Internet" />
              <PreviewTile title="🛡️ Dana Darurat" desc="Target 3–6 bulan" />
              <PreviewTile title="📈 Laporan" desc="Grafik, PDF & Excel" />
            </div>
          </>
        )}

        {/* Transaksi Terakhir */}
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-800">Transaksi Terakhir</span>
            <span className="text-xs text-gray-400">Contoh</span>
          </div>
          <ul className="divide-y divide-gray-50">
            {devData.recentTx.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 px-4 py-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${tx.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                  {tx.type === 'income' ? '↑' : '↓'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-800 truncate">{tx.category}</p>
                  <p className="text-xs text-gray-400">{tx.date}</p>
                </div>
                <span className={`text-sm font-semibold flex-shrink-0 ${tx.type === 'income' ? 'text-emerald-600' : 'text-red-500'}`}>
                  {tx.type === 'income' ? '+' : '-'}{formatRupiah(tx.amount, false)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </main>

      {/* Bottom Nav Preview */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 md:hidden">
        <div className="max-w-2xl mx-auto flex">
          {[
            { label: 'Beranda', icon: LayoutDashboard, active: true },
            { label: 'Transaksi', icon: ArrowLeftRight, active: false },
            { label: 'Dompet', icon: Wallet, active: false },
            { label: 'Tabungan', icon: Target, active: false },
            { label: 'Laporan', icon: BarChart3, active: false },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-xs font-medium ${item.active ? config.accentTextColor : 'text-gray-400'}`}>
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-3 shadow-sm">
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className={`text-sm font-bold ${color} leading-tight`}>{value}</p>
    </div>
  );
}

function PreviewTile({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-3">
      <p className="text-xs font-bold text-gray-900">{title}</p>
      <p className="text-[11px] text-gray-400 mt-0.5">{desc}</p>
    </div>
  );
}

function getDevPreviewData(category: AppCategory) {
  const dailyLimit = hitungBatasHarian({ sisaUang: 420_000, tanggalKiriman: 5, today: new Date(2026, 10, 26) });
  const signals = analyzeCostRadar(
    [
      { id: '1', categoryId: 'kopi', categoryName: 'Kopi & Jajan', amount: 18_000, transactionDate: new Date().toISOString().slice(0, 10) },
      { id: '2', categoryId: 'kopi', categoryName: 'Kopi & Jajan', amount: 22_000, transactionDate: new Date().toISOString().slice(0, 10) },
      { id: '3', categoryId: 'kopi', categoryName: 'Kopi & Jajan', amount: 15_000, transactionDate: new Date().toISOString().slice(0, 10) },
      { id: '4', categoryId: 'kopi', categoryName: 'Kopi & Jajan', amount: 20_000, transactionDate: new Date().toISOString().slice(0, 10) },
    ],
    [],
  );
  const sppStatuses = hitungSppStatus(
    [
      { childId: 'c1', childName: 'Raka', schoolName: 'SDN 01', sppAmount: 350_000, sppDueDay: 28 },
      { childId: 'c2', childName: 'Dina', schoolName: 'SMPN 03', sppAmount: 450_000, sppDueDay: 10 },
    ],
    new Set(),
    new Date(2026, 10, 26),
  );

  if (category === 'umkm') {
    return {
      heroLabel: 'Total Saldo Usaha',
      balance: 14_750_000,
      heroSub: 'Kas Usaha + Rekening Usaha',
      income: 8_400_000,
      expense: 4_150_000,
      dailyLimit,
      signals,
      sppStatuses,
      recentTx: [
        { id: '1', type: 'income', category: 'Penjualan Produk', date: '26 Nov 2026', amount: 450_000 },
        { id: '2', type: 'expense', category: 'Bahan Baku', date: '25 Nov 2026', amount: 210_000 },
        { id: '3', type: 'income', category: 'Penjualan Produk', date: '25 Nov 2026', amount: 320_000 },
      ],
    };
  }

  if (category === 'pelajar') {
    return {
      heroLabel: 'Sisa Uang Bulan Ini',
      balance: 420_000,
      heroSub: `Sisa ${dailyLimit.sisaHari} hari menuju kiriman berikutnya`,
      income: 1_500_000,
      expense: 1_080_000,
      dailyLimit,
      signals,
      sppStatuses,
      recentTx: [
        { id: '1', type: 'expense', category: 'Makan & Minum', date: '26 Nov 2026', amount: 28_000 },
        { id: '2', type: 'expense', category: 'Kopi & Jajan', date: '25 Nov 2026', amount: 20_000 },
        { id: '3', type: 'income', category: 'Kiriman Orang Tua', date: '05 Nov 2026', amount: 1_500_000 },
      ],
    };
  }

  return {
    heroLabel: 'Saldo Rekening Keluarga',
    balance: 18_250_000,
    heroSub: 'Rekening Keluarga + Kas Rumah',
    income: 12_000_000,
    expense: 6_450_000,
    dailyLimit,
    signals,
    sppStatuses,
    recentTx: [
      { id: '1', type: 'expense', category: 'Belanja Bulanan', date: '25 Nov 2026', amount: 650_000 },
      { id: '2', type: 'expense', category: 'Listrik & Air', date: '20 Nov 2026', amount: 420_000 },
      { id: '3', type: 'income', category: 'Gaji/Penghasilan', date: '01 Nov 2026', amount: 12_000_000 },
    ],
  };
}
