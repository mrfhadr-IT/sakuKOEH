'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  PieChart,
  Settings,
  Store,
  Target,
  X,
} from 'lucide-react';
import Sidebar from './Sidebar';
import Logo from '@/components/Logo';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';

interface LegacyLayoutProps {
  children: ReactNode;
}

export default function LegacyLayout({ children }: LegacyLayoutProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<AppCategory>('pelajar');

  useEffect(() => {
    const timer = setTimeout(() => {
      if (pathname?.includes('/dashboard/umkm')) setActiveCategory('umkm');
      else if (pathname?.includes('/dashboard/pelajar')) setActiveCategory('pelajar');
      else if (pathname?.includes('/dashboard/keluarga')) setActiveCategory('keluarga');
      else {
        try {
          const saved = localStorage.getItem('sakukita.active_category') as AppCategory | null;
          if (saved === 'umkm' || saved === 'pelajar' || saved === 'keluarga') {
            setActiveCategory(saved);
          }
        } catch {
          // ignore
        }
      }
      setMoreOpen(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname]);

  const catConfig = getCategoryConfig(activeCategory);
  const dashboardHref = catConfig.dashboardRoute;

  const isDashActive = pathname?.startsWith('/dashboard');
  const isTxActive = pathname === '/transaksi';
  const isBudgetActive = pathname === '/budget';
  const isTargetActive = pathname === '/target';
  const isMoreRouteActive =
    pathname === '/laporan' ||
    pathname === '/literasi' ||
    pathname === '/pengaturan' ||
    pathname === '/pilih-kategori';

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 flex-shrink-0 bg-white border-r border-gray-200 sticky top-0 h-screen overflow-y-auto">
        <Sidebar />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-white border-b border-gray-200 px-4 min-h-[56px] flex items-center justify-between gap-2">
          <Link href={dashboardHref} className="min-h-[44px] flex items-center">
            <Logo nameClassName="text-lg" />
          </Link>
          <Link
            href="/pilih-kategori"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800"
          >
            <span>Mode: {catConfig.label}</span>
          </Link>
        </header>

        <main className="flex-1 p-4 pb-24 md:p-6 md:pb-6 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 shadow-lg"
      >
        <div className="grid grid-cols-5">
          <Link
            href={dashboardHref}
            aria-current={isDashActive ? 'page' : undefined}
            className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              isDashActive ? 'text-emerald-700 bg-emerald-50/60' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/transaksi"
            aria-current={isTxActive ? 'page' : undefined}
            className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              isTxActive ? 'text-emerald-700 bg-emerald-50/60' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
            <span>Transaksi</span>
          </Link>

          <Link
            href="/budget"
            aria-current={isBudgetActive ? 'page' : undefined}
            className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              isBudgetActive ? 'text-emerald-700 bg-emerald-50/60' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <PieChart className="w-5 h-5" aria-hidden="true" />
            <span>Budget</span>
          </Link>

          <Link
            href="/target"
            aria-current={isTargetActive ? 'page' : undefined}
            className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              isTargetActive ? 'text-emerald-700 bg-emerald-50/60' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Target className="w-5 h-5" aria-hidden="true" />
            <span>Target</span>
          </Link>

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="Menu lainnya dan ganti mode"
            className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              moreOpen || isMoreRouteActive
                ? 'text-emerald-700 bg-emerald-50/60'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/40 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl p-4 pb-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-gray-900">Menu Lainnya &amp; Mode</h2>
                <p className="text-xs text-gray-600">Pilih halaman atau ubah mode akun Anda</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 px-1">
                Fitur Lainnya
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <Link
                  href="/laporan"
                  className="min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                >
                  <BarChart3 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Laporan Keuangan</span>
                </Link>
                <Link
                  href="/literasi"
                  className="min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                >
                  <BookOpen className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Literasi Keuangan</span>
                </Link>
                <Link
                  href="/pengaturan"
                  className="min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                >
                  <Settings className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Pengaturan Akun</span>
                </Link>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 px-1">
                Ganti Mode Aplikasi
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <Link
                  href="/dashboard/pelajar"
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm font-semibold ${
                    activeCategory === 'pelajar'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'border-gray-200 text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <GraduationCap className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    Mode Pelajar
                  </span>
                  {activeCategory === 'pelajar' && <span className="text-xs font-bold">Aktif</span>}
                </Link>
                <Link
                  href="/dashboard/umkm"
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm font-semibold ${
                    activeCategory === 'umkm'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'border-gray-200 text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Store className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    Mode UMKM
                  </span>
                  {activeCategory === 'umkm' && <span className="text-xs font-bold">Aktif</span>}
                </Link>
                <Link
                  href="/dashboard/keluarga"
                  className={`min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm font-semibold ${
                    activeCategory === 'keluarga'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'border-gray-200 text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Home className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    Mode Rumah Tangga
                  </span>
                  {activeCategory === 'keluarga' && <span className="text-xs font-bold">Aktif</span>}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
