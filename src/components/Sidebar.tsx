'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/firebase/AuthContext';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';

export default function Sidebar({ active }: { active?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [activeCategory, setActiveCategory] = useState<AppCategory>('pelajar');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (pathname?.includes('/dashboard/umkm')) {
      setActiveCategory('umkm');
      localStorage.setItem('sakukita.active_category', 'umkm');
    } else if (pathname?.includes('/dashboard/pelajar')) {
      setActiveCategory('pelajar');
      localStorage.setItem('sakukita.active_category', 'pelajar');
    } else if (pathname?.includes('/dashboard/keluarga')) {
      setActiveCategory('keluarga');
      localStorage.setItem('sakukita.active_category', 'keluarga');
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
  }, [pathname]);

  const catConfig = getCategoryConfig(activeCategory);

  const linkClass = (href: string, key: string) => {
    const isActive =
      active === key ||
      pathname === href ||
      (href === '/dashboard' && pathname?.startsWith('/dashboard'));
    return `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
      isActive
        ? 'bg-gray-900 text-white font-semibold shadow-sm'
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

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/masuk');
      router.refresh();
    } catch (err) {
      console.error('Logout gagal:', err);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="p-4 flex flex-col h-full text-gray-900">
      <div className="mb-4">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Logo aplikasi" width={40} height={40} className="app-logo" />
          <span className="text-xl font-extrabold text-gray-900">SakuKOEH</span>
        </Link>
        <p className="text-xs text-gray-500 mt-0.5">Keuangan Terpadu</p>
      </div>

      {/* Mode Kategori Aktif */}
      <div className={`mb-5 p-3 rounded-xl border ${catConfig.accentLightBg} flex items-center justify-between gap-2`}>
        <span className={`text-xs font-bold ${catConfig.accentTextColor}`}>
          Mode: {catConfig.label}
        </span>
        <Link href="/pilih-kategori" className="text-xs font-semibold text-gray-700 underline hover:text-gray-900">
          Ganti
        </Link>
      </div>

      {activeCategory === 'umkm' ? (
        <>
          <h6 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Operasional Bisnis
          </h6>
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan')}
              className={`text-left ${linkClass('/dashboard', 'dash')}`}
            >
              <span className="w-5 text-center">▦</span>
              <span>Dashboard UMKM</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('ringkasan', 'pos-log')}
              className="text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <span className="w-5 text-center">🧾</span>
              <span>Penjualan / Kasir</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-menu')}
              className="text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <span className="w-5 text-center">☕</span>
              <span>Produk &amp; Menu</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-stok')}
              className="text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <span className="w-5 text-center">📦</span>
              <span>Inventaris / Stok</span>
            </button>
          </nav>

          <h6 className="mt-5 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Keuangan &amp; Akuntansi
          </h6>
          <nav className="flex flex-col gap-1">
            <Link href="/transaksi" className={linkClass('/transaksi', 'trx')}>
              <span className="w-5 text-center">☰</span>
              <span>Transaksi &amp; Kas</span>
            </Link>
            <button
              type="button"
              onClick={() => navigateUmkmSection('kalkulator')}
              className="text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <span className="w-5 text-center">🧮</span>
              <span>Kalkulator Bisnis (HPP)</span>
            </button>
            <button
              type="button"
              onClick={() => navigateUmkmSection('operasional', 'umkm-utang')}
              className="text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900 font-medium"
            >
              <span className="w-5 text-center">💳</span>
              <span>Utang &amp; Piutang</span>
            </button>
            <Link href="/budget" className={linkClass('/budget', 'bud')}>
              <span className="w-5 text-center">▣</span>
              <span>Budget Usaha</span>
            </Link>
            <Link href="/laporan" className={linkClass('/laporan', 'lap')}>
              <span className="w-5 text-center">▮</span>
              <span>Laporan</span>
            </Link>
            <Link href="/literasi" className={linkClass('/literasi', 'lit')}>
              <span className="w-5 text-center">📘</span>
              <span>Literasi Keuangan</span>
            </Link>
            <Link href="/pengaturan" className={linkClass('/pengaturan', 'set')}>
              <span className="w-5 text-center">⚙</span>
              <span>Pengaturan Usaha</span>
            </Link>
          </nav>
        </>
      ) : (
        <>
          <h6 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Menu Utama
          </h6>
          <nav className="flex flex-col gap-1">
            <Link href={catConfig.dashboardRoute} className={linkClass('/dashboard', 'dash')}>
              <span className="w-5 text-center">▦</span>
              <span>Dashboard {catConfig.label}</span>
            </Link>
            <Link href="/transaksi" className={linkClass('/transaksi', 'trx')}>
              <span className="w-5 text-center">☰</span>
              <span>Transaksi</span>
            </Link>
            <Link href="/budget" className={linkClass('/budget', 'bud')}>
              <span className="w-5 text-center">▣</span>
              <span>Budget</span>
            </Link>
            <Link href="/target" className={linkClass('/target', 'tgt')}>
              <span className="w-5 text-center">◎</span>
              <span>Target Menabung</span>
            </Link>
            <Link href="/laporan" className={linkClass('/laporan', 'lap')}>
              <span className="w-5 text-center">▮</span>
              <span>Laporan</span>
            </Link>
            <Link href="/literasi" className={linkClass('/literasi', 'lit')}>
              <span className="w-5 text-center">📘</span>
              <span>Literasi Keuangan</span>
            </Link>
            <Link href="/pengaturan" className={linkClass('/pengaturan', 'set')}>
              <span className="w-5 text-center">⚙</span>
              <span>Pengaturan</span>
            </Link>
          </nav>
        </>
      )}

      <h6 className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
        Pindah Mode
      </h6>
      <nav className="flex flex-col gap-1">
        <Link href="/dashboard/umkm" className={linkClass('/dashboard/umkm', 'umkm')}>
          <span className="w-5 text-center">🏪</span>
          <span>Mode UMKM</span>
        </Link>
        <Link href="/dashboard/pelajar" className={linkClass('/dashboard/pelajar', 'pelajar')}>
          <span className="w-5 text-center">🎓</span>
          <span>Mode Pelajar</span>
        </Link>
        <Link href="/dashboard/keluarga" className={linkClass('/dashboard/keluarga', 'keluarga')}>
          <span className="w-5 text-center">🏡</span>
          <span>Mode Rumah Tangga</span>
        </Link>
      </nav>

      {/* Akun & Keluar */}
      <div className="mt-auto pt-5 border-t border-gray-100 space-y-2">
        {user && (
          <div className="px-2">
            <p className="text-xs font-semibold text-gray-800 truncate">
              {user.displayName || 'Pengguna SakuKOEH'}
            </p>
            {user.email && (
              <p className="text-[11px] text-gray-400 truncate">{user.email}</p>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
        >
          <LogOut className="w-4 h-4" />
          <span>{loggingOut ? 'Keluar...' : user ? 'Keluar dari Akun' : 'Ke Halaman Masuk'}</span>
        </button>
      </div>
    </div>
  );
}
