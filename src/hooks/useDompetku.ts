import { useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AppCategory } from '@/types/database';
import { auth } from '@/lib/firebase/config';
import {
  setTransactionWithId as fbSetTransactionWithId,
  deleteTransaction as fbDeleteTransaction,
  subscribeTransactions,
  type Transaction as FbTransaction,
} from '@/lib/firebase/db';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from '@/lib/constants/categories';

/**
 * Hook pengelolaan keuangan per mode (`umkm`, `pelajar`, `keluarga`),
 * tersinkronisasi secara realtime dengan Firebase Firestore saat user login
 * dan tetap menyimpan cache lokal di localStorage.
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

function getStorageKey(category: AppCategory) {
  return `dompetku.v1.${category}`;
}

/**
 * Migrasi aman kategori lama mode Pelajar agar data transaksi & budget lama tetap utuh:
 * - Memperbarui label "Transport" ("KRL & Ojol") menjadi "Transportasi"
 * - Memisahkan "Kos" sebagai kategori tersendiri dari "Belanja" ("Skincare & Kos")
 */
function migrateStoredCategories(storedCats: Category[], category: AppCategory): Category[] {
  if (category !== 'pelajar') return storedCats;

  const updated = storedCats.map((cat) => {
    if (cat.id === 'transport' && (cat.n === 'Transport' || cat.s === 'KRL & Ojol')) {
      return {
        ...cat,
        n: 'Transportasi',
        s: cat.s === 'KRL & Ojol' ? 'Perjalanan harian & ojek' : cat.s,
      };
    }
    if (cat.id === 'belanja' && cat.s === 'Skincare & Kos') {
      return {
        ...cat,
        s: 'Kebutuhan & perlengkapan pribadi',
      };
    }
    if (cat.id === 'makan' && cat.s === 'Kantin & Kost') {
      return {
        ...cat,
        s: 'Warteg, kantin & lauk harian',
      };
    }
    return cat;
  });

  if (!updated.some((c) => c.id === 'kos')) {
    const defaultKos = DEFAULT_EXPENSE_CATEGORIES.pelajar.find((c) => c.id === 'kos');
    if (defaultKos) {
      const belanjaIdx = updated.findIndex((c) => c.id === 'belanja');
      if (belanjaIdx >= 0) {
        updated.splice(belanjaIdx, 0, defaultKos);
      } else {
        updated.push(defaultKos);
      }
    }
  }

  return updated;
}

function mapFirestoreToLocalTx(remote: FbTransaction, category: AppCategory): Transaction | null {
  if (!remote.id || remote.type === 'transfer') return null;
  const txType: 'in' | 'out' = remote.type === 'income' ? 'in' : 'out';
  const defaultCat =
    txType === 'in'
      ? DEFAULT_INCOME_CATEGORIES[category][0]?.id ?? 'lain'
      : DEFAULT_EXPENSE_CATEGORIES[category][0]?.id ?? 'lain';

  let ts = Date.parse(remote.transaction_date || '');
  if (isNaN(ts)) ts = Date.now();
  if (remote.created_at && typeof remote.created_at.toMillis === 'function') {
    ts = remote.created_at.toMillis();
  }

  return {
    id: remote.id,
    type: txType,
    n: remote.note?.trim() || (txType === 'in' ? 'Pemasukan' : 'Pengeluaran'),
    c: remote.category_id || defaultCat,
    a: Number(remote.amount) || 0,
    d: remote.transaction_date || new Date().toISOString().slice(0, 10),
    ts,
  };
}

export function useDompetku(category?: AppCategory) {
  const [resolvedCategory, setResolvedCategory] = useState<AppCategory>(category ?? 'pelajar');
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);

  const [S, setS] = useState<Setting>({ name: 'Pengguna', warn: 75, theme: 'auto', alok: 0 });
  const [cats, setCats] = useState<Category[]>(DEFAULT_EXPENSE_CATEGORIES[category ?? 'pelajar']);
  const [incCats, setIncCats] = useState<IncCategory[]>(DEFAULT_INCOME_CATEGORIES[category ?? 'pelajar']);
  const [tx, setTx] = useState<Transaction[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);

  // Optimistic local write buffer agar transaksi baru langsung tampil sebelum snapshot Firestore balik
  const pendingLocalTxRef = useRef<Map<string, Transaction>>(new Map());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setAuthUser(u));
    return unsub;
  }, []);

  // Tentukan kategori aktif jika tidak dikirim via props
  useEffect(() => {
    const timer = setTimeout(() => {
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
    }, 0);
    return () => clearTimeout(timer);
  }, [category]);

  // Load dari localStorage saat kategori siap & saat ada update eksternal
  const loadFromStorage = useCallback(() => {
    const key = getStorageKey(resolvedCategory);
    const defaultCats = DEFAULT_EXPENSE_CATEGORIES[resolvedCategory];
    setIncCats(DEFAULT_INCOME_CATEGORIES[resolvedCategory]);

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
        setCats(migrateStoredCategories(data.cats, resolvedCategory));
      } else if (data.b) {
        setCats(defaultCats.map((c) => ({ ...c, b: Number(data.b[c.id]) ?? c.b })));
      } else {
        setCats(defaultCats);
      }
      if (Array.isArray(data.incCats) && data.incCats.length > 0) {
        setIncCats(data.incCats);
      } else {
        setIncCats(DEFAULT_INCOME_CATEGORIES[resolvedCategory]);
      }
    } catch (e) {
      console.error('Failed to load dompetku data', e);
    } finally {
      setHydrated(true);
    }
  }, [resolvedCategory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFromStorage();
    }, 0);
    const handler = () => loadFromStorage();
    window.addEventListener('sakukita-data-updated', handler);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('sakukita-data-updated', handler);
    };
  }, [loadFromStorage]);

  // Realtime sync dari Firebase Firestore (termasuk transaksi dari Telegram Bot)
  useEffect(() => {
    if (!authUser) return;

    const unsub = subscribeTransactions(authUser.uid, resolvedCategory, (remoteRows) => {
      const mapped = remoteRows
        .map((r) => mapFirestoreToLocalTx(r, resolvedCategory))
        .filter((x): x is Transaction => x !== null);

      const remoteIds = new Set(mapped.map((m) => m.id));
      // Bersihkan buffer optimistic yang sudah dikonfirmasi oleh snapshot Firestore
      for (const id of Array.from(pendingLocalTxRef.current.keys())) {
        if (remoteIds.has(id)) pendingLocalTxRef.current.delete(id);
      }

      const merged = [...mapped, ...Array.from(pendingLocalTxRef.current.values())];
      merged.sort((a, b) => (a.ts || 0) - (b.ts || 0));
      setTx(merged);
    });

    return () => unsub();
  }, [authUser, resolvedCategory]);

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
  }, [S, tx, targets, cats, incCats, resolvedCategory, hydrated]);

  const addTransaction = useCallback(
    (
      type: 'in' | 'out',
      name: string,
      amount: number,
      categoryId: string,
      date: string,
      receiptUrl?: string | null
    ) => {
      const txId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const newTx: Transaction = {
        id: txId,
        type,
        n: name.trim(),
        c: categoryId,
        a: amount,
        d: date,
        ts: Date.now(),
      };

      const user = auth.currentUser;
      if (user) {
        pendingLocalTxRef.current.set(txId, newTx);
      }
      setTx((prev) => [...prev, newTx]);

      if (user) {
        fbSetTransactionWithId(user.uid, txId, {
          type: type === 'in' ? 'income' : 'expense',
          amount,
          note: name.trim(),
          category_id: categoryId,
          wallet_id: 'default',
          app_category: resolvedCategory,
          transaction_date: date,
          receipt_url: receiptUrl ?? null,
          source: 'web',
        }).catch((e) => {
          pendingLocalTxRef.current.delete(txId);
          console.warn('[Firestore] addTransaction gagal:', e);
        });
      }
    },
    [resolvedCategory]
  );

  const deleteTransaction = useCallback((id: string) => {
    pendingLocalTxRef.current.delete(id);
    setTx((prev) => prev.filter((t) => t.id !== id));

    const user = auth.currentUser;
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
    hydrated,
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
