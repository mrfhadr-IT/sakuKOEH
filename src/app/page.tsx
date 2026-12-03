import Link from 'next/link';
import { ArrowRight, TrendingUp, GraduationCap, Home, Shield, Smartphone, BarChart3 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Logo aplikasi" width={40} height={40} className="app-logo" />
            SakuKOEH
          </span>
          <div className="flex gap-2">
            <Link href="/masuk" className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors">
              Masuk
            </Link>
            <Link href="/daftar" className="px-4 py-2 text-sm font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
              Daftar Gratis
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 pt-16 pb-12 text-center">
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            Gratis untuk semua pengguna
          </div>
          <div className="inline-flex items-center gap-2 mb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Logo aplikasi" width={96} height={96} className="app-logo--large" />
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight mb-4">
            Atur Keuangan Lebih<br />
            <span className="text-emerald-600">Mudah & Cerdas</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
            sakuKOEH dirancang khusus untuk UMKM, Pelajar, dan Keluarga Indonesia.
            Catat pemasukan, pantau pengeluaran, dan raih tujuan keuangan Anda.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/daftar"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200"
            >
              Mulai Gratis Sekarang <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/masuk"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-gray-700 font-semibold rounded-xl border border-gray-200 hover:border-gray-300 transition-all"
            >
              Sudah punya akun? Masuk
            </Link>
            <Link
              href="/preview"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-50 text-emerald-700 font-semibold rounded-xl border border-emerald-200 hover:bg-emerald-100 transition-all"
            >
              Lihat Preview Dashboard
            </Link>
          </div>
        </section>

        {/* Kartu Kategori */}
        <section className="max-w-6xl mx-auto px-4 py-12">
          <h2 className="text-2xl font-bold text-center text-gray-900 mb-8">
            Satu Aplikasi untuk Semua Kebutuhan
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <CategoryCard
              icon={<TrendingUp className="w-8 h-8 text-emerald-600" />}
              title="UMKM"
              color="emerald"
              description="Hitung HPP, laba bersih, stok bahan baku, utang piutang, dan invoice digital — semua dalam satu tempat."
              features={['Hitung HPP & Harga Jual', 'Manajemen Stok', 'Invoice Digital', 'Laporan Laba Rugi']}
            />
            <CategoryCard
              icon={<GraduationCap className="w-8 h-8 text-indigo-600" />}
              title="Pelajar"
              color="indigo"
              description="Pantau batas pengeluaran harian, deteksi kebocoran uang, split bill teman, dan lacak tabungan."
              features={['Batas Harian Otomatis', 'Cost Radar', 'Split Bill', 'Target Tabungan']}
            />
            <CategoryCard
              icon={<Home className="w-8 h-8 text-amber-600" />}
              title="Rumah Tangga"
              color="amber"
              description="Kelola SPP anak, tagihan rutin, anggaran belanja bersama, dan dana darurat rumah tangga."
              features={['Reminder SPP', 'Kalender Tagihan', 'Dana Darurat', 'Anggaran Bersama']}
            />
          </div>
        </section>

        {/* Fitur Unggulan */}
        <section className="bg-gray-50 py-12">
          <div className="max-w-6xl mx-auto px-4">
            <h2 className="text-2xl font-bold text-center text-gray-900 mb-8">
              Fitur untuk Semua Pengguna
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: <Smartphone className="w-5 h-5" />, title: 'Catat dalam 2 Ketukan', desc: 'Antarmuka mobile-first yang cepat dan intuitif' },
                { icon: <BarChart3 className="w-5 h-5" />, title: 'Grafik & Laporan', desc: 'Visualisasi keuangan yang mudah dipahami' },
                { icon: <Shield className="w-5 h-5" />, title: 'Data Aman', desc: 'Enkripsi end-to-end dengan Supabase Auth & RLS' },
              ].map((f) => (
                <div key={f.title} className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3 text-gray-700">
                    {f.icon}
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
                  <p className="text-sm text-gray-500">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Bawah */}
        <section className="max-w-6xl mx-auto px-4 py-16 text-center">
          <h2 className="text-3xl font-extrabold text-gray-900 mb-4">
            Siap Mulai Atur Keuangan?
          </h2>
          <p className="text-gray-600 mb-6">Gratis selamanya untuk fitur dasar. Daftar sekarang.</p>
          <Link
            href="/daftar"
            className="inline-flex items-center gap-2 px-8 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 text-lg"
          >
            Daftar Sekarang <ArrowRight className="w-5 h-5" />
          </Link>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-6 text-center text-sm text-gray-400">
        © {new Date().getFullYear()} SakuKOEH — Aplikasi pengatur keuangan Indonesia
      </footer>
    </div>
  );
}

function CategoryCard({
  icon, title, color, description, features,
}: {
  icon: React.ReactNode; title: string; color: 'emerald' | 'indigo' | 'amber';
  description: string; features: string[];
}) {
  const colorMap = {
    emerald: { border: 'border-emerald-200', bg: 'bg-emerald-50', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
    indigo: { border: 'border-indigo-200', bg: 'bg-indigo-50', badge: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500' },
    amber: { border: 'border-amber-200', bg: 'bg-amber-50', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  }[color];

  return (
    <div className={`bg-white rounded-2xl border-2 ${colorMap.border} p-6 shadow-sm hover:shadow-md transition-shadow`}>
      <div className={`w-16 h-16 ${colorMap.bg} rounded-2xl flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-600 mb-4">{description}</p>
      <ul className="space-y-2">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2 text-sm text-gray-700">
            <span className={`w-1.5 h-1.5 rounded-full ${colorMap.dot} flex-shrink-0`} />
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}
