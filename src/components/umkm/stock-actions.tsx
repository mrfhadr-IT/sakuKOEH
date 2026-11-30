'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Minus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function StockAdjustButtons({ materialId, currentQty }: { materialId: string; currentQty: number }) {
  const router = useRouter();
  const supabase = createClient();
  const [busy, setBusy] = useState(false);

  const adjust = async (delta: number) => {
    const next = Math.max(0, currentQty + delta);
    setBusy(true);
    await supabase.from('materials').update({ stock_qty: next }).eq('id', materialId);
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={busy || currentQty <= 0}
        onClick={() => adjust(-1)}
        className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40"
        aria-label="Kurangi stok"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => adjust(1)}
        className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
        aria-label="Tambah stok"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
