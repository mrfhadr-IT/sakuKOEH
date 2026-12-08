'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TrendingUp, GraduationCap, Home, ChevronDown, User, LogOut, PlusSquare } from 'lucide-react';
import Logo from '@/components/Logo';
import { updateUserProfile } from '@/lib/firebase/db';
import { useAuth } from '@/lib/firebase/AuthContext';
import type { AppCategory } from '@/types/database';
import { getCategoryConfig } from '@/lib/constants/categories';
import { useState } from 'react';

interface Props {
  activeCategory: AppCategory;
  ownedCategories: AppCategory[];
  userFullName: string;
  avatarUrl: string | null;
  userId: string;
}

const categoryIcons: Record<AppCategory, React.ReactNode> = {
  umkm: <TrendingUp className="w-4 h-4" />,
  pelajar: <GraduationCap className="w-4 h-4" />,
  keluarga: <Home className="w-4 h-4" />,
};

export default function AppHeader({ activeCategory, ownedCategories, userFullName, avatarUrl, userId }: Props) {
  const router = useRouter();
  const { logout } = useAuth();
  const config = getCategoryConfig(activeCategory);
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const switchCategory = async (cat: AppCategory) => {
    setShowCategoryMenu(false);
    await updateUserProfile(userId, { active_category: cat });
    router.refresh();
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setShowUserMenu(false);
    try {
      await logout();
      router.replace('/');
      router.refresh();
    } catch (err) {
      console.error('Logout gagal:', err);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Logo + Category Switcher */}
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="mr-2">
            <Logo nameClassName="text-base" />
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => { setShowCategoryMenu((v) => !v); setShowUserMenu(false); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-colors ${config.accentLightBg} ${config.accentTextColor}`}
              aria-label="Ganti kategori"
            >
              {categoryIcons[activeCategory]}
              {config.label}
              <ChevronDown className="w-3 h-3" />
            </button>

            {showCategoryMenu && (
              <div className="absolute left-0 top-full mt-1.5 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50">
                <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Mode Aktif</div>
                {ownedCategories.map((cat) => {
                  const catConfig = getCategoryConfig(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => switchCategory(cat)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-gray-50 ${cat === activeCategory ? `font-semibold ${catConfig.accentTextColor}` : 'text-gray-700'}`}
                    >
                      {categoryIcons[cat]} {catConfig.label}
                      {cat === activeCategory && <span className="ml-auto text-xs text-gray-400">Aktif</span>}
                    </button>
                  );
                })}
                <div className="border-t border-gray-100 mt-1 pt-1">
                  <Link
                    href="/pilih-kategori"
                    onClick={() => setShowCategoryMenu(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    <PlusSquare className="w-4 h-4" /> Tambah Mode
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => { setShowUserMenu((v) => !v); setShowCategoryMenu(false); }}
            className="flex items-center gap-2 rounded-full hover:bg-gray-100 p-1 transition-colors"
            aria-label="Menu pengguna"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={userFullName} className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                {userFullName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50">
              <div className="px-3 py-2 text-xs text-gray-400 truncate">{userFullName}</div>
              <div className="border-t border-gray-100" />
              <Link href="/profil" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                <User className="w-4 h-4" /> Profil
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" /> {loggingOut ? 'Keluar...' : 'Keluar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
