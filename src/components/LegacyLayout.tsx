import React, { ReactNode } from 'react';
import Link from 'next/link';
import Sidebar from './Sidebar';
import Logo from '@/components/Logo';

interface LegacyLayoutProps {
  children: ReactNode;
}

export default function LegacyLayout({ children }: LegacyLayoutProps) {
  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-64 flex-shrink-0 bg-white border-r border-gray-200 sticky top-0 h-screen overflow-y-auto">
        <Sidebar />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 bg-white border-b border-gray-200 px-4 h-14 flex items-center justify-between">
          <Link href="/" className="text-lg font-extrabold text-gray-900">
            <Logo size={28} nameClassName="text-lg" />
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Link href="/dashboard" className="px-2.5 py-1.5 rounded-lg bg-gray-100 text-gray-800">
              Dashboard
            </Link>
            <Link href="/transaksi" className="px-2.5 py-1.5 rounded-lg bg-gray-100 text-gray-800">
              Transaksi
            </Link>
            <Link href="/pilih-kategori" className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700">
              Mode
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
