'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

  const linkClass = (href: string, key: string) => {
    const isActive =
      active === key ||
      pathname === href ||
      (href === '/dashboard' && pathname?.startsWith('/dashboard') && key === 'dash');
    return `flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors ${
      isActive
        ? 'bg-emerald-600 text-white font-semibold shadow-sm'
        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium'
    }`;
  };

  const modeClass = (href: string, key: AppCategory) => {
    const isCurrentMode = activeCategory === key || pathname === href;
    return `flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors ${
      isCurrentMode
        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold'
        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium'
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
    <div className="p-4 flex flex-col h-full text-gray-900">
      <div className="mb-4">
        <Link href="/" className="flex items-center gap-2.5 min-h-[44px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Logo SakuKOEH" width={40} height={40} className="app-logo" />
          <span className="text-xl font-extrabold text-gray-900">SakuKOEH</span>
        </Link>
        <p className="text-xs text-gray-600 mt-0.5">Keuangan Terpadu</p>
      </div>

      {/* Mode Kategori Aktif */}
      <div className="mb-5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-emerald-800">
          Mode: {catConfig.label}
        </span>
        <Link
          href="/pilih-kategori"
          className="text-xs font-semibold text-emerald-800 underline hover:text-emerald-950 py-1 px-1.5"
        >
          Ganti
        </Link>
      </div>

      {activeCategory === 'umkm' ? (
        <>
          <h6 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Operasional Bisnis
          </h6>
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan')}
              className={`text-left ${linkClass('/dashboard', 'dash')}`}
            >
              <LayoutDashboard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Dashboard UMKM</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan', 'pos-log')}
              className="text-left flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <Receipt className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Penjualan / Kasir</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-menu')}
              className="text-left flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <Coffee className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Produk &amp; Menu</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-stok')}
              className="text-left flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <Package className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Inventaris / Stok</span>
            </button>
          </nav>

          <h6 className="mt-5 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Keuangan &amp; Akuntansi
          </h6>
          <nav className="flex flex-col gap-1">
            <Link href="/transaksi" className={linkClass('/transaksi', 'trx')}>
              <ArrowLeftRight className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Transaksi &amp; Kas</span>
            </Link>
            <button
              type="button"
              onClick={() => navigateUmkmSection('kalkulator')}
              className="text-left flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <Calculator className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Kalkulator Bisnis (HPP)</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-utang')}
              className="text-left flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <CreditCard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Utang &amp; Piutang</span>
            </button>
            <Link href="/budget" className={linkClass('/budget', 'bud')}>
              <PieChart className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Budget Usaha</span>
            </Link>
            <Link href="/laporan" className={linkClass('/laporan', 'lap')}>
              <BarChart3 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Laporan</span>
            </Link>
            <Link href="/literasi" className={linkClass('/literasi', 'lit')}>
              <BookOpen className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Literasi Keuangan</span>
            </Link>
            <Link href="/pengaturan" className={linkClass('/pengaturan', 'set')}>
              <Settings className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Pengaturan Usaha</span>
            </Link>
          </nav>
        </>
      ) : (
        <>
          <h6 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Menu Utama
          </h6>
          <nav className="flex flex-col gap-1">
            <Link href={catConfig.dashboardRoute} className={linkClass('/dashboard', 'dash')}>
              <LayoutDashboard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Dashboard {catConfig.label}</span>
            </Link>
            <Link href="/transaksi" className={linkClass('/transaksi', 'trx')}>
              <ArrowLeftRight className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Transaksi</span>
            </Link>
            <Link href="/budget" className={linkClass('/budget', 'bud')}>
              <PieChart className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Budget</span>
            </Link>
            <Link href="/target" className={linkClass('/target', 'tgt')}>
              <Target className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Target Menabung</span>
            </Link>
            <Link href="/laporan" className={linkClass('/laporan', 'lap')}>
              <BarChart3 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Laporan</span>
            </Link>
            <Link href="/literasi" className={linkClass('/literasi', 'lit')}>
              <BookOpen className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Literasi Keuangan</span>
            </Link>
            <Link href="/pengaturan" className={linkClass('/pengaturan', 'set')}>
              <Settings className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Pengaturan</span>
            </Link>
          </nav>
        </>
      )}

      <h6 className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
        Pindah Mode
      </h6>
      <nav className="flex flex-col gap-1">
        <Link href="/dashboard/umkm" className={modeClass('/dashboard/umkm', 'umkm')}>
          <Store className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>Mode UMKM</span>
        </Link>
        <Link href="/dashboard/pelajar" className={modeClass('/dashboard/pelajar', 'pelajar')}>
          <GraduationCap className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>Mode Pelajar</span>
        </Link>
        <Link href="/dashboard/keluarga" className={modeClass('/dashboard/keluarga', 'keluarga')}>
          <Home className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>Mode Rumah Tangga</span>
        </Link>
      </nav>
    </div>
  );
}
