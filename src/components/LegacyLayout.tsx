'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  PieChart,
  Plus,
  Search,
  Settings,
  Store,
  Target,
  X,
} from 'lucide-react';
import Sidebar from './Sidebar';
import Logo from '@/components/Logo';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { useAuth } from '@/lib/firebase/AuthContext';
import { SAKU_EASE } from '@/components/ui/MotionPrimitives';
import UserAvatar from '@/components/ui/UserAvatar';
import { getGreetingName } from '@/lib/profile/profileHelpers';

interface LegacyLayoutProps {
  children: ReactNode;
}

export default function LegacyLayout({ children }: LegacyLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<AppCategory>('pelajar');
  const [dateLabel, setDateLabel] = useState('');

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
      setDateLabel(
        new Intl.DateTimeFormat('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(new Date())
      );
      setMoreOpen(false);
      setNotifOpen(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname]);

  const catConfig = getCategoryConfig(activeCategory);
  const dashboardHref = catConfig.dashboardRoute;
  const fullName = profile?.full_name || user?.displayName || '';
  const avatarUrl = profile?.avatar_url !== undefined ? profile.avatar_url : user?.photoURL ?? null;
  const displayName = getGreetingName({
    nickname: profile?.nickname,
    fullName: profile?.full_name,
    authDisplayName: user?.displayName,
  });

  const isDashActive = pathname?.startsWith('/dashboard');
  const isTxActive = pathname === '/transaksi';
  const isBudgetActive = pathname === '/budget';
  const isTargetActive = pathname === '/target';
  const isMoreRouteActive =
    pathname === '/laporan' ||
    pathname === '/literasi' ||
    pathname === '/pengaturan' ||
    pathname === '/pilih-kategori';

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim().toLowerCase();
    if (!q) {
      router.push('/transaksi');
      return;
    }
    if (q.includes('budget') || q.includes('anggaran')) router.push('/budget');
    else if (q.includes('target') || q.includes('tabung')) router.push('/target');
    else if (q.includes('lapor') || q.includes('pdf')) router.push('/laporan');
    else if (q.includes('literasi') || q.includes('kuis')) router.push('/literasi');
    else if (q.includes('atur') || q.includes('telegram') || q.includes('akun') || q.includes('profil')) router.push('/pengaturan');
    else router.push('/transaksi');
    setQuickSearch('');
  };

  return (
    <div className="flex min-h-screen bg-[#F8F9FC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 flex-shrink-0 bg-white border-r border-slate-200/80 sticky top-0 h-screen overflow-y-auto">
        <Sidebar />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Modern Header (Desktop & Mobile) */}
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 md:px-6 min-h-[64px] flex items-center justify-between gap-3">
          {/* Left: Mobile Logo / Desktop Greeting */}
          <div className="flex items-center gap-3 min-w-0">
            <Link href={dashboardHref} className="md:hidden min-h-[44px] flex items-center flex-shrink-0">
              <Logo nameClassName="text-base" />
            </Link>
            <Link
              href="/pengaturan#profil"
              title="Atur profil pengguna"
              className="hidden md:flex items-center gap-2.5 min-w-0 group rounded-xl px-2 py-1 -ml-2 hover:bg-slate-100/80 transition-colors"
            >
              <UserAvatar name={fullName || displayName} avatarUrl={avatarUrl} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                  Halo, {displayName}
                </p>
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  {dateLabel || 'Ringkasan Keuangan'} • Mode {catConfig.label}
                </p>
              </div>
            </Link>
          </div>

          {/* Center: Quick Search (Desktop) */}
          <form
            onSubmit={handleQuickSearch}
            className="hidden lg:flex items-center flex-1 max-w-sm relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5" aria-hidden="true" />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Cari transaksi, budget, target..."
              className="w-full min-h-[40px] pl-10 pr-4 py-1.5 text-xs bg-slate-100/80 hover:bg-slate-100 focus:bg-white text-slate-900 border border-transparent focus:border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />
          </form>

          {/* Right: Mode Badge, Notifikasi, & CTA Gradient */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href="/pilih-kategori"
              className="hidden sm:inline-flex md:hidden min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200/80 text-xs font-bold text-indigo-700"
            >
              <span>{catConfig.label}</span>
            </Link>

            <div className="relative">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi keuangan"
                className="min-h-[44px] min-w-[44px] md:min-h-[40px] md:min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 relative"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
              </motion.button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: SAKU_EASE }}
                    className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-2.5 z-50"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-extrabold text-slate-900">Info &amp; Pengingat</span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Aktif
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Pantau batas harian dan kategori Anda secara berkala di mode{' '}
                      <strong className="text-slate-900">{catConfig.label}</strong>.
                    </p>
                    <div className="flex gap-2 pt-1">
                      <Link
                        href="/literasi"
                        onClick={() => setNotifOpen(false)}
                        className="flex-1 text-center py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
                      >
                        Materi Literasi
                      </Link>
                      <Link
                        href="/pengaturan"
                        onClick={() => setNotifOpen(false)}
                        className="flex-1 text-center py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200"
                      >
                        Bot Telegram
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              href="/transaksi"
              className="min-h-[44px] md:min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#5558E8] hover:to-[#7C3AED] text-white text-xs font-bold shadow-sm shadow-indigo-500/25 transition-all active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Catat Cepat</span>
              <span className="sm:hidden">Catat</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:p-6 md:pb-8 overflow-x-hidden">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: SAKU_EASE }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.08)]"
      >
        <div className="grid grid-cols-5">
          {[
            { href: dashboardHref, label: 'Dashboard', icon: LayoutDashboard, active: isDashActive },
            { href: '/transaksi', label: 'Transaksi', icon: ArrowLeftRight, active: isTxActive },
            { href: '/budget', label: 'Budget', icon: PieChart, active: isBudgetActive },
            { href: '/target', label: 'Target', icon: Target, active: isTargetActive },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
                  item.active ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-x-1.5 top-1 bottom-1 rounded-xl bg-indigo-50/90 border border-indigo-100"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-5 h-5" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="Menu lainnya dan ganti mode"
            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors ${
              moreOpen || isMoreRouteActive
                ? 'text-indigo-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {(moreOpen || isMoreRouteActive) && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                className="absolute inset-x-1.5 top-1 bottom-1 rounded-xl bg-indigo-50/90 border border-indigo-100"
                aria-hidden="true"
              />
            )}
            <Menu className="relative z-10 w-5 h-5" aria-hidden="true" />
            <span className="relative z-10">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Drawer Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end"
            onClick={() => setMoreOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.26, ease: SAKU_EASE }}
              className="w-full bg-white rounded-t-3xl p-5 pb-7 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <Link
                  href="/pengaturan#profil"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3 min-w-0"
                >
                  <UserAvatar name={fullName || displayName} avatarUrl={avatarUrl} size="md" />
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-slate-900 truncate">Halo, {displayName}</h2>
                    <p className="text-xs text-indigo-600 font-semibold truncate">Ketuk untuk atur profil</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Tutup menu"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 flex-shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  Fitur Lainnya
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  <Link
                    href="/laporan"
                    className="min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <BarChart3 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>Laporan Keuangan</span>
                  </Link>
                  <Link
                    href="/literasi"
                    className="min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <BookOpen className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>Literasi Keuangan</span>
                  </Link>
                  <Link
                    href="/pengaturan"
                    className="min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Settings className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>Pengaturan Akun</span>
                  </Link>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  Ganti Mode Aplikasi
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  <Link
                    href="/dashboard/pelajar"
                    className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold ${
                      activeCategory === 'pelajar'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <GraduationCap className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      Mode Pelajar
                    </span>
                    {activeCategory === 'pelajar' && <span className="text-xs font-bold text-emerald-600">Aktif</span>}
                  </Link>
                  <Link
                    href="/dashboard/umkm"
                    className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold ${
                      activeCategory === 'umkm'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Store className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      Mode UMKM
                    </span>
                    {activeCategory === 'umkm' && <span className="text-xs font-bold text-emerald-600">Aktif</span>}
                  </Link>
                  <Link
                    href="/dashboard/keluarga"
                    className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold ${
                      activeCategory === 'keluarga'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : 'border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Home className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      Mode Rumah Tangga
                    </span>
                    {activeCategory === 'keluarga' && <span className="text-xs font-bold text-emerald-600">Aktif</span>}
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
