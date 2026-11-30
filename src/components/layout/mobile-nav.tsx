'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ArrowLeftRight, Wallet, Target, BarChart3 } from 'lucide-react';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';

interface Props { activeCategory: AppCategory }

const baseNavItems = [
  { href: '/dashboard', label: 'Beranda', icon: LayoutDashboard },
  { href: '/transaksi', label: 'Transaksi', icon: ArrowLeftRight },
  { href: '/dompet', label: 'Dompet', icon: Wallet },
  { href: '/tabungan', label: 'Tabungan', icon: Target },
  { href: '/laporan', label: 'Laporan', icon: BarChart3 },
];

export default function MobileNav({ activeCategory }: Props) {
  const pathname = usePathname();
  const config = getCategoryConfig(activeCategory);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 md:hidden safe-area-pb" aria-label="Navigasi utama">
      <div className="max-w-2xl mx-auto flex">
        {baseNavItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-xs font-medium transition-colors ${isActive ? config.accentTextColor : 'text-gray-400 hover:text-gray-600'}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
