'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { AppCategory } from '@/types/database';

export default function DashboardRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const active = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      if (active === 'umkm' || active === 'pelajar' || active === 'keluarga') {
        router.replace(`/dashboard/${active}`);
        return;
      }
    } catch {
      // ignore storage errors
    }
    router.replace('/pilih-kategori');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-500">
      Mengarahkan ke dashboard kategori Anda...
    </div>
  );
}
