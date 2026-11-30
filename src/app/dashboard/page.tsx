'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/firebase/AuthContext';
import { getUserProfile } from '@/lib/firebase/db';
import { Loader2 } from 'lucide-react';
import type { AppCategory } from '@/types/database';

const VALID: AppCategory[] = ['umkm', 'pelajar', 'keluarga'];

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/masuk');
      return;
    }

    async function redirect() {
      // 1. Cek localStorage dulu (lebih cepat)
      try {
        const local = localStorage.getItem('sakukita.active_category') as AppCategory | null;
        if (local && VALID.includes(local)) {
          router.replace(`/dashboard/${local}`);
          return;
        }
      } catch {
        // ignore
      }

      // 2. Fallback ke Firestore
      try {
        const profile = await getUserProfile(user!.uid);
        const cat = profile?.active_category;
        if (cat && VALID.includes(cat)) {
          // Simpan ke localStorage agar kali berikutnya lebih cepat
          localStorage.setItem('sakukita.active_category', cat);
          router.replace(`/dashboard/${cat}`);
          return;
        }
      } catch {
        // ignore
      }

      // 3. Belum pilih kategori
      router.replace('/pilih-kategori');
    }

    redirect().finally(() => setChecking(false));
  }, [user, authLoading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 gap-3 text-sm text-gray-500">
      <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
      Mengarahkan ke dashboard...
    </div>
  );
}
