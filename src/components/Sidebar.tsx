'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Calculator,
  Coffee,
  CreditCard,
  GraduationCap,
  Home,
  LayoutDashboard,
  Package,
  PieChart,
  Receipt,
  Settings,
  Sparkles,
  Store,
  Target,
} from 'lucide-react';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { auth } from '@/lib/firebase/config';
import { updateUserProfile } from '@/lib/firebase/db';

export default function Sidebar({ active }: { active?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<AppCategory>('pelajar');

  useEffect(() => {
    let detected: AppCategory | null = null;
    if (pathname?.includes('/dashboard/umkm')) {
      detected = 'umkm';
    } else if (pathname?.includes('/dashboard/pelajar')) {
      detected = 'pelajar';
    } else if (pathname?.includes('/dashboard/keluarga')) {
      detected = 'keluarga';
    }

    const timer = setTimeout(() => {
      if (detected) {
        setActiveCategory(detected);
        localStorage.setItem('sakukita.active_category', detected);
        if (auth.currentUser) {
          updateUserProfile(auth.currentUser.uid, { active_category: detected }).catch(() => {});
        }
      } else {
        try {
          const saved = localStorage.getItem('sakukita.active_category') as AppCategory | null;
          if (saved === 'umkm' || saved === 'pelajar' || saved === 'keluarga') {
            setActiveCategory(saved);
          }
        } catch {
          // ignore
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [pathname]);

  const catConfig = getCategoryConfig(activeCategory);

  const isNavActive = (href: string, key: string) =>
    active === key ||
    pathname === href ||
    (href === '/dashboard' && pathname?.startsWith('/dashboard') && key === 'dash');

  const renderNavItem = (
    href: string,
    key: string,
    label: string,
    Icon: React.ComponentType<{ className?: string }>
  ) => {
    const activeItem = isNavActive(href, key);
    return (
      <Link
        key={key}
        href={href}
        className={`relative flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors ${
          activeItem
            ? 'text-white font-semibold'
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium'
        }`}
      >
        {activeItem && (
          <motion.span
            layoutId="sidebar-active-pill"
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-md shadow-indigo-500/20"
            aria-hidden="true"
          />
        )}
        <Icon className="relative z-10 w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span className="relative z-10 truncate">{label}</span>
      </Link>
    );
  };

  const modeClass = (href: string, key: AppCategory) => {
    const isCurrentMode = activeCategory === key || pathname === href;
    return `flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm transition-all ${
      isCurrentMode
        ? 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/80 font-bold shadow-sm'
        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium border border-transparent'
    }`;
  };

  const navigateUmkmSection = (tab: string, hash?: string) => {
    const targetUrl = `/dashboard/umkm?tab=${tab}${hash ? `#${hash}` : ''}`;
    if (pathname === '/dashboard/umkm') {
      window.history.pushState({}, '', targetUrl);
      window.dispatchEvent(new Event('umkm-tab-change'));
    } else {
      router.push(targetUrl);
    }
  };

  return (
    <div className="p-4 flex flex-col h-full text-slate-900 bg-white">
      <div className="mb-5 px-1">
        <Link href="/" className="flex items-center gap-2.5 min-h-[44px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Logo SakuKOEH" width={40} height={40} className="app-logo rounded-xl" />
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 block leading-none">
              SakuKOEH
            </span>
            <span className="text-[11px] font-medium text-slate-500 mt-1 block">
              Smart Finance Platform
            </span>
          </div>
        </Link>
      </div>

      {/* Mode Kategori Aktif */}
      <div className="mb-5 p-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/90 via-violet-50/60 to-blue-50/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white inline-flex items-center justify-center flex-shrink-0 shadow-sm">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
              Mode Aktif
            </p>
            <p className="text-xs font-extrabold text-slate-900 truncate">{catConfig.label}</p>
          </div>
        </div>
        <Link
          href="/pilih-kategori"
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-white px-2.5 py-1.5 rounded-lg border border-indigo-100 shadow-sm flex-shrink-0"
        >
          Ganti
        </Link>
      </div>

      {activeCategory === 'umkm' ? (
        <>
          <h6 className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Operasional Bisnis
          </h6>
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan')}
              className={`relative text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors ${
                isNavActive('/dashboard', 'dash')
                  ? 'text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium'
              }`}
            >
              {isNavActive('/dashboard', 'dash') && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-md shadow-indigo-500/20"
                  aria-hidden="true"
                />
              )}
              <LayoutDashboard className="relative z-10 w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span className="relative z-10">Dashboard UMKM</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan', 'pos-log')}
              className="text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium"
            >
              <Receipt className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Penjualan / Kasir</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-menu')}
              className="text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium"
            >
              <Coffee className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Produk &amp; Menu</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-stok')}
              className="text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium"
            >
              <Package className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Inventaris / Stok</span>
            </button>
          </nav>

          <h6 className="mt-5 mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Keuangan &amp; Akuntansi
          </h6>
          <nav className="flex flex-col gap-1">
            {renderNavItem('/transaksi', 'trx', 'Transaksi & Kas', ArrowLeftRight)}
            <button
              type="button"
              onClick={() => navigateUmkmSection('kalkulator')}
              className="text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium"
            >
              <Calculator className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Kalkulator Bisnis (HPP)</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-utang')}
              className="text-left flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium"
            >
              <CreditCard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Utang &amp; Piutang</span>
            </button>
            {renderNavItem('/budget', 'bud', 'Budget Usaha', PieChart)}
            {renderNavItem('/laporan', 'lap', 'Laporan', BarChart3)}
            {renderNavItem('/literasi', 'lit', 'Literasi Keuangan', BookOpen)}
            {renderNavItem('/pengaturan', 'set', 'Pengaturan Usaha', Settings)}
          </nav>
        </>
      ) : (
        <>
          <h6 className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Menu Utama
          </h6>
          <nav className="flex flex-col gap-1">
            {renderNavItem(catConfig.dashboardRoute, 'dash', `Dashboard ${catConfig.label}`, LayoutDashboard)}
            {renderNavItem('/transaksi', 'trx', 'Transaksi', ArrowLeftRight)}
            {renderNavItem('/budget', 'bud', 'Budget', PieChart)}
            {renderNavItem('/target', 'tgt', 'Target Menabung', Target)}
            {renderNavItem('/laporan', 'lap', 'Laporan', BarChart3)}
            {renderNavItem('/literasi', 'lit', 'Literasi Keuangan', BookOpen)}
            {renderNavItem('/pengaturan', 'set', 'Pengaturan', Settings)}
          </nav>
        </>
      )}

      <h6 className="mt-6 mb-2 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Pindah Mode
      </h6>
      <nav className="flex flex-col gap-1.5">
        <Link href="/dashboard/umkm" className={modeClass('/dashboard/umkm', 'umkm')}>
          <span className="flex items-center gap-2.5">
            <Store className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>Mode UMKM</span>
          </span>
          {activeCategory === 'umkm' && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
        </Link>
        <Link href="/dashboard/pelajar" className={modeClass('/dashboard/pelajar', 'pelajar')}>
          <span className="flex items-center gap-2.5">
            <GraduationCap className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>Mode Pelajar</span>
          </span>
          {activeCategory === 'pelajar' && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
        </Link>
        <Link href="/dashboard/keluarga" className={modeClass('/dashboard/keluarga', 'keluarga')}>
          <span className="flex items-center gap-2.5">
            <Home className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>Mode Rumah Tangga</span>
          </span>
          {activeCategory === 'keluarga' && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
        </Link>
      </nav>
    </div>
  );
}
