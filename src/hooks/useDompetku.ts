import { useEffect, useState, useCallback } from 'react';
import type { AppCategory } from '@/types/database';
import { auth } from '@/lib/firebase/config';
import { addTransaction as fbAddTransaction, deleteTransaction as fbDeleteTransaction } from '@/lib/firebase/db';

/**
 * Hook yang memporting logika `script.js` ke dalam React,
 * kini mendukung pemisahan data per kategori (`umkm`, `pelajar`, `keluarga`).
 */

export interface Category {
  id: string;
  n: string;
  s: string;
  ic: string;
  b: number; // batas bulanan
  c: string; // warna
}

export interface IncCategory {
  id: string;
  n: string;
  ic: string;
}

export interface Setting {
  name: string;
  warn: number;
  theme: 'auto' | 'light' | 'dark';
  alok: number;
}

export interface Target {
  n: string; // nama target
  d?: string; // tenggat (YYYY-MM)
  v: number; // nilai tercapai
  t: number; // nilai target
  monthlySaving?: number;
  months?: number;
  startDate?: string;
  priority?: 'tinggi' | 'sedang' | 'rendah';
  flexibility?: 'ketat' | 'fleksibel';
  riskProfile?: 'konservatif' | 'moderat' | 'agresif';
  selectedInstrument?: string;
  strategyApplied?: boolean;
}

export interface Transaction {
  id: string;
  type: 'in' | 'out';
  n: string; // keterangan
  c: string; // kategori id
  a: number; // amount
  d: string; // date (YYYY-MM-DD)
  ts: number; // timestamp milis
}

const DEFAULT_CATS: Record<AppCategory, Category[]> = {
  umkm: [
    { id: 'bahan', n: 'Bahan Baku', s: 'Stok & Supplier', ic: '📦', b: 0, c: '#059669' },
    { id: 'operasional', n: 'Operasional', s: 'Listrik, Gas & Sewa', ic: '⚡', b: 0, c: '#0d9488' },
    { id: 'gaji', n: 'Gaji Karyawan', s: 'Upah & Lembur', ic: '👥', b: 0, c: '#0284c7' },
    { id: 'marketing', n: 'Promosi & Iklan', s: 'Sosmed & Kemasan', ic: '📣', b: 0, c: '#7c3aed' },
    { id: 'lain_umkm', n: 'Lain-lain Usaha', s: 'Biaya Tak Terduga', ic: '🧾', b: 0, c: '#64748b' },
  ],
  pelajar: [
    { id: 'makan', n: 'Makan', s: 'Kantin & Kost', ic: '🍴', b: 0, c: '#c97a00' },
    { id: 'jajan', n: 'Jajan & Kafe', s: 'Kopi & Cemilan', ic: '☕', b: 0, c: '#e09900' },
    { id: 'kuliah', n: 'Kuliah', s: 'Fotokopi & Modul', ic: '📘', b: 0, c: '#4f7ba3' },
    { id: 'transport', n: 'Transport', s: 'KRL & Ojol', ic: '🚆', b: 0, c: '#1fa982' },
    { id: 'belanja', n: 'Belanja', s: 'Skincare & Kos', ic: '🛍', b: 0, c: '#5b7a99' },
  ],
  keluarga: [
    { id: 'dapur', n: 'Belanja Dapur', s: 'Sembako & Masak', ic: '🛒', b: 0, c: '#d97706' },
    { id: 'tagihan', n: 'Tagihan Rutin', s: 'Listrik, Air & WiFi', ic: '💡', b: 0, c: '#ea580c' },
    { id: 'sekolah', n: 'Pendidikan Anak', s: 'SPP & Perlengkapan', ic: '🎒', b: 0, c: '#2563eb' },
    { id: 'kesehatan', n: 'Kesehatan', s: 'Obat & Asuransi', ic: '🏥', b: 0, c: '#dc2626' },
    { id: 'keluarga_lain', n: 'Rekreasi & Lainnya', s: 'Akhir Pekan', ic: '🏡', b: 0, c: '#65a30d' },
  ],
};

const DEFAULT_INC_CATS: Record<AppCategory, IncCategory[]> = {
  umkm: [
    { id: 'penjualan', n: 'Penjualan Produk', ic: '🛍️' },
    { id: 'jasa', n: 'Pendapatan Jasa', ic: '🛠️' },
    { id: 'modal', n: 'Tambahan Modal', ic: '🏦' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
  pelajar: [
    { id: 'kiriman', n: 'Kiriman Ortu', ic: '💵' },
    { id: 'gaji', n: 'Gaji / Part-time', ic: '💼' },
    { id: 'beasiswa', n: 'Beasiswa', ic: '🎓' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
  keluarga: [
    { id: 'gaji_utama', n: 'Gaji Bulanan', ic: '💼' },
    { id: 'usaha_sampingan', n: 'Usaha Sampingan', ic: '🏡' },
    { id: 'bonus', n: 'Bonus / THR', ic: '🎁' },
    { id: 'lain', n: 'Lainnya', ic: '➕' },
  ],
};

function getStorageKey(category: AppCategory) {
  return `dompetku.v1.${category}`;
}

export function useDompetku(category?: AppCategory) {
  const [resolvedCategory, setResolvedCategory] = useState<AppCategory>(category ?? 'pelajar');
  const [hydrated, setHydrated] = useState(false);

  const [S, setS] = useState<Setting>({ name: 'Pengguna', warn: 75, theme: 'auto', alok: 0 });
  const [cats, setCats] = useState<Category[]>(DEFAULT_CATS[category ?? 'pelajar']);
  const [incCats, setIncCats] = useState<IncCategory[]>(DEFAULT_INC_CATS[category ?? 'pelajar']);
  const [tx, setTx] = useState<Transaction[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);

  // Tentukan kategori aktif jika tidak dikirim via props
  useEffect(() => {
    if (category) {
      setResolvedCategory(category);
      return;
    }
    try {
      const saved = localStorage.getItem('sakukita.active_category') as AppCategory | null;
      if (saved === 'umkm' || saved === 'pelajar' || saved === 'keluarga') {
        setResolvedCategory(saved);
      }
    } catch {
      // ignore
    }
  }, [category]);

  // Load dari localStorage saat kategori siap & saat ada update eksternal (mis. dari AI Widget)
  const loadFromStorage = useCallback(() => {
    const key = getStorageKey(resolvedCategory);
    const defaultCats = DEFAULT_CATS[resolvedCategory];
    setIncCats(DEFAULT_INC_CATS[resolvedCategory]);

    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        setCats(defaultCats);
        setTx([]);
        setTargets([]);
        setS({ name: 'Pengguna', warn: 75, theme: 'auto', alok: 0 });
        setHydrated(true);
        return;
      }
      const data = JSON.parse(raw);
      if (data.S) setS((prev) => ({ ...prev, ...data.S }));
      setTx(Array.isArray(data.tx) ? data.tx : []);
      setTargets(Array.isArray(data.targets) ? data.targets : []);
      if (Array.isArray(data.cats) && data.cats.length > 0) {
        setCats(data.cats);
      } else if (data.b) {
        setCats(defaultCats.map((c) => ({ ...c, b: Number(data.b[c.id]) ?? c.b })));
      } else {
        setCats(defaultCats);
      }
      if (Array.isArray(data.incCats) && data.incCats.length > 0) {
        setIncCats(data.incCats);
      } else {
        setIncCats(DEFAULT_INC_CATS[resolvedCategory]);
      }
    } catch (e) {
      console.error('Failed to load dompetku data', e);
    } finally {
      setHydrated(true);
    }
  }, [resolvedCategory]);

  useEffect(() => {
    loadFromStorage();
    const handler = () => loadFromStorage();
    window.addEventListener('sakukita-data-updated', handler);
    return () => window.removeEventListener('sakukita-data-updated', handler);
  }, [loadFromStorage]);

  // Simpan ke localStorage setiap state berubah (setelah initial load)
  useEffect(() => {
    if (!hydrated) return;
    const key = getStorageKey(resolvedCategory);
    const payload = {
      S,
      tx,
      targets,
      cats,
      incCats,
      b: Object.fromEntries(cats.map((c) => [c.id, c.b])),
    };
    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      console.error('Failed to save dompetku data', e);
    }
  }, [S, tx, targets, cats, resolvedCategory, hydrated]);

  const addTransaction = useCallback(
    (type: 'in' | 'out', name: string, amount: number, categoryId: string, date: string) => {
      const newTx: Transaction = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        type,
        n: name.trim(),
        c: categoryId,
        a: amount,
        d: date,
        ts: Date.now(),
      };
      setTx((prev) => [...prev, newTx]);

      // Sync ke Firestore jika user sudah login
      const user = auth?.currentUser;
      if (user) {
        fbAddTransaction(user.uid, {
          type: type === 'in' ? 'income' : 'expense',
          amount,
          note: name.trim(),
          category_id: categoryId,
          wallet_id: 'default',
          app_category: resolvedCategory,
          transaction_date: date,
        }).catch((e) => console.warn('[Firestore] addTransaction gagal:', e));
      }
    },
    [resolvedCategory]
  );

  const deleteTransaction = useCallback((id: string) => {
    setTx((prev) => prev.filter((t) => t.id !== id));

    // Sync hapus ke Firestore jika user login
    const user = auth?.currentUser;
    if (user) {
      fbDeleteTransaction(user.uid, id).catch((e) =>
        console.warn('[Firestore] deleteTransaction gagal:', e)
      );
    }
  }, []);

  const setCategoryBudget = useCallback((catId: string, budget: number) => {
    setCats((prev) =>
      prev.map((c) => (c.id === catId ? { ...c, b: Math.max(0, budget) } : c))
    );
  }, []);

  const addCategory = useCallback(
    (type: 'in' | 'out', name: string, icon = '🏷️', budget = 0) => {
      const id = `custom_${Date.now().toString(36)}`;
      if (type === 'out') {
        setCats((prev) => [
          ...prev,
          { id, n: name.trim(), s: 'Kategori kustom', ic: icon || '🏷️', b: Math.max(0, budget), c: '#059669' },
        ]);
      } else {
        setIncCats((prev) => [...prev, { id, n: name.trim(), ic: icon || '💰' }]);
      }
    },
    []
  );

  const deleteCategory = useCallback((type: 'in' | 'out', catId: string) => {
    if (type === 'out') {
      setCats((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== catId) : prev));
    } else {
      setIncCats((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== catId) : prev));
    }
  }, []);

  const updateCategory = useCallback((catId: string, updates: Partial<Category>) => {
    setCats((prev) =>
      prev.map((c) => (c.id === catId ? { ...c, ...updates } : c))
    );
  }, []);

  const updateAlok = useCallback((alok: number) => {
    setS((prev) => ({ ...prev, alok: Math.max(0, alok) }));
  }, []);

  const addTarget = useCallback(
    (name: string, amount: number, deadline?: string, extra?: Partial<Target>) => {
      const newTarget: Target = {
        n: name.trim(),
        d: deadline,
        v: Math.max(0, extra?.v ?? 0),
        t: amount,
        ...extra,
      };
      setTargets((prev) => [...prev, newTarget]);
    },
    []
  );

  const updateTarget = useCallback((index: number, updates: Partial<Target>) => {
    setTargets((prev) => prev.map((t, i) => (i === index ? { ...t, ...updates } : t)));
  }, []);

  const addToTarget = useCallback((index: number, amount: number) => {
    setTargets((prev) =>
      prev.map((t, i) => (i === index ? { ...t, v: Math.min(t.t, t.v + amount) } : t))
    );
  }, []);

  const deleteTarget = useCallback((index: number) => {
    setTargets((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const isIn = useCallback((item: Transaction) => item.type === 'in', []);
  const sum = useCallback((arr: Transaction[]) => arr.reduce((acc, x) => acc + x.a, 0), []);

  const todayKey = (() => {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  })();

  return {
    category: resolvedCategory,
    S,
    setS,
    cats,
    setCats,
    incCats,
    tx,
    setTx,
    targets,
    setTargets,
    addTransaction,
    deleteTransaction,
    setCategoryBudget,
    addCategory,
    deleteCategory,
    updateCategory,
    updateAlok,
    addTarget,
    updateTarget,
    addToTarget,
    deleteTarget,
    isIn,
    sum,
    todayKey,
  };
}
