/**
 * Firestore database helpers — pengganti supabase.from('...').
 *
 * Struktur koleksi Firestore:
 *   users/{uid}                      (doc — profil)
 *   users/{uid}/categories           (sub-koleksi)
 *   users/{uid}/wallets              (sub-koleksi)
 *   users/{uid}/transactions         (sub-koleksi)
 *   users/{uid}/budgets              (sub-koleksi)
 *   users/{uid}/savings              (sub-koleksi)
 *   users/{uid}/bills                (sub-koleksi)
 *   users/{uid}/subscriptions        (sub-koleksi)
 *   users/{uid}/children             (sub-koleksi)
 *   users/{uid}/materials            (sub-koleksi — UMKM)
 *   users/{uid}/products             (sub-koleksi — UMKM)
 *   users/{uid}/receivables_payables (sub-koleksi — UMKM)
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  type DocumentData,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './config';
import type { AppCategory } from '@/types/database';

// ── Helpers ───────────────────────────────────────────────────────────────────

function userRef(uid: string) {
  return doc(db, 'users', uid);
}

function subCol(uid: string, colName: string) {
  return collection(db, 'users', uid, colName);
}

// ── Profil ────────────────────────────────────────────────────────────────────

export interface UserProfile {
  full_name: string;
  nickname?: string | null;
  email: string;
  phone?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  active_category?: AppCategory | null;
  created_at?: Timestamp;
  updated_at?: Timestamp;
}

export async function createUserProfile(uid: string, data: Omit<UserProfile, 'created_at' | 'updated_at'>) {
  const ref = userRef(uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { ...data, created_at: serverTimestamp(), updated_at: serverTimestamp() });
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(userRef(uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export async function updateUserProfile(uid: string, data: Partial<UserProfile>) {
  await setDoc(userRef(uid), { ...data, updated_at: serverTimestamp() } as DocumentData, { merge: true });
}

// ── Kategori ──────────────────────────────────────────────────────────────────

export interface UserCategory {
  id?: string;
  category: AppCategory;
  onboarding_completed: boolean;
  onboarding_data?: DocumentData | null;
}

export async function getUserCategories(uid: string): Promise<UserCategory[]> {
  const snap = await getDocs(subCol(uid, 'categories'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as UserCategory));
}

export async function upsertUserCategory(uid: string, category: AppCategory, data: Partial<UserCategory>) {
  const q = query(subCol(uid, 'categories'), where('category', '==', category));
  const snap = await getDocs(q);
  if (snap.empty) {
    await addDoc(subCol(uid, 'categories'), { category, onboarding_completed: false, ...data });
  } else {
    await updateDoc(snap.docs[0].ref, data as DocumentData);
  }
}

// ── Wallet ────────────────────────────────────────────────────────────────────

export interface Wallet {
  id?: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet';
  balance: number;
  app_category: AppCategory;
}

export async function getWallets(uid: string, category?: AppCategory): Promise<Wallet[]> {
  const constraints: QueryConstraint[] = [];
  if (category) constraints.push(where('app_category', '==', category));
  const snap = await getDocs(query(subCol(uid, 'wallets'), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Wallet));
}

export async function addWallet(uid: string, wallet: Omit<Wallet, 'id'>) {
  return addDoc(subCol(uid, 'wallets'), { ...wallet, created_at: serverTimestamp() });
}

export async function updateWallet(uid: string, walletId: string, data: Partial<Wallet>) {
  await updateDoc(doc(db, 'users', uid, 'wallets', walletId), data as DocumentData);
}

// ── Transaksi ─────────────────────────────────────────────────────────────────

export interface Transaction {
  id?: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  note: string | null;
  category_id: string | null;
  wallet_id: string;
  to_wallet_id?: string | null;
  app_category: AppCategory;
  transaction_date: string;
  receipt_url?: string | null;
  source?: 'web' | 'telegram';
  created_at?: Timestamp;
}

export async function getTransactions(uid: string, category: AppCategory, limitCount = 50): Promise<Transaction[]> {
  const snap = await getDocs(
    query(
      subCol(uid, 'transactions'),
      where('app_category', '==', category),
      orderBy('transaction_date', 'desc'),
      limit(limitCount)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Transaction));
}

/**
 * Subscribe realtime ke transaksi user berdasarkan mode aktif.
 * Menggunakan single-field query (app_category) agar tidak memerlukan composite index manual.
 */
export function subscribeTransactions(
  uid: string,
  category: AppCategory,
  onData: (txs: Transaction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(subCol(uid, 'transactions'), where('app_category', '==', category));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Transaction));
      onData(items);
    },
    (err) => {
      console.warn('[Firestore] subscribeTransactions error:', err);
      onError?.(err);
    }
  );
}

async function applyWalletDeltaForTx(uid: string, tx: Omit<Transaction, 'id'>) {
  if (tx.wallet_id && tx.wallet_id !== 'default') {
    const walletSnap = await getDoc(doc(db, 'users', uid, 'wallets', tx.wallet_id));
    if (walletSnap.exists()) {
      const currentBalance = (walletSnap.data() as Wallet).balance;
      const delta = tx.type === 'income' ? tx.amount : -tx.amount;
      await updateDoc(walletSnap.ref, { balance: currentBalance + delta });
    }
  }

  if (tx.type === 'transfer' && tx.to_wallet_id) {
    const toSnap = await getDoc(doc(db, 'users', uid, 'wallets', tx.to_wallet_id));
    if (toSnap.exists()) {
      const toBalance = (toSnap.data() as Wallet).balance;
      await updateDoc(toSnap.ref, { balance: toBalance + tx.amount });
    }
  }
}

export async function addTransaction(uid: string, tx: Omit<Transaction, 'id'>) {
  const txRef = await addDoc(subCol(uid, 'transactions'), {
    ...tx,
    source: tx.source ?? 'web',
    created_at: serverTimestamp(),
  });
  await applyWalletDeltaForTx(uid, tx);
  return txRef;
}

/**
 * Simpan transaksi dengan ID dokumen tertentu agar ID lokal & ID Firestore identik.
 */
export async function setTransactionWithId(uid: string, txId: string, tx: Omit<Transaction, 'id'>) {
  const txRef = doc(db, 'users', uid, 'transactions', txId);
  await setDoc(txRef, {
    ...tx,
    source: tx.source ?? 'web',
    created_at: serverTimestamp(),
  });
  await applyWalletDeltaForTx(uid, tx);
  return txRef;
}

export async function deleteTransaction(uid: string, txId: string) {
  await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
}

// ── Budget ────────────────────────────────────────────────────────────────────

export interface Budget {
  id?: string;
  category_name: string;
  limit_amount: number;
  app_category: AppCategory;
}

export async function getBudgets(uid: string, category: AppCategory): Promise<Budget[]> {
  const snap = await getDocs(
    query(subCol(uid, 'budgets'), where('app_category', '==', category))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Budget));
}

export async function addBudget(uid: string, budget: Omit<Budget, 'id'>) {
  return addDoc(subCol(uid, 'budgets'), budget);
}

export async function deleteBudget(uid: string, budgetId: string) {
  await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
}

// ── Tabungan ──────────────────────────────────────────────────────────────────

export interface Saving {
  id?: string;
  name: string;
  target_amount: number;
  current_amount: number;
  app_category: AppCategory;
  deadline?: string | null;
}

export async function getSavings(uid: string, category: AppCategory): Promise<Saving[]> {
  const snap = await getDocs(
    query(subCol(uid, 'savings'), where('app_category', '==', category))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Saving));
}

export async function addSaving(uid: string, saving: Omit<Saving, 'id'>) {
  return addDoc(subCol(uid, 'savings'), saving);
}

export async function updateSaving(uid: string, savingId: string, data: Partial<Saving>) {
  await updateDoc(doc(db, 'users', uid, 'savings', savingId), data as DocumentData);
}

export async function deleteSaving(uid: string, savingId: string) {
  await deleteDoc(doc(db, 'users', uid, 'savings', savingId));
}

// ── Tagihan (Bills) ───────────────────────────────────────────────────────────

export interface Bill {
  id?: string;
  name: string;
  amount: number;
  due_date: string;
  is_paid: boolean;
  app_category: AppCategory;
}

export async function getBills(uid: string, category: AppCategory): Promise<Bill[]> {
  const snap = await getDocs(
    query(subCol(uid, 'bills'), where('app_category', '==', category))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Bill));
}

export async function addBill(uid: string, bill: Omit<Bill, 'id'>) {
  return addDoc(subCol(uid, 'bills'), bill);
}

export async function updateBill(uid: string, billId: string, data: Partial<Bill>) {
  await updateDoc(doc(db, 'users', uid, 'bills', billId), data as DocumentData);
}

export async function deleteBill(uid: string, billId: string) {
  await deleteDoc(doc(db, 'users', uid, 'bills', billId));
}

// ── Subscriptions ─────────────────────────────────────────────────────────────

export interface Subscription {
  id?: string;
  name: string;
  amount: number;
  billing_date: number;
  app_category: AppCategory;
}

export async function getSubscriptions(uid: string, category: AppCategory): Promise<Subscription[]> {
  const snap = await getDocs(
    query(subCol(uid, 'subscriptions'), where('app_category', '==', category))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Subscription));
}

export async function addSubscription(uid: string, sub: Omit<Subscription, 'id'>) {
  return addDoc(subCol(uid, 'subscriptions'), sub);
}

export async function deleteSubscription(uid: string, subId: string) {
  await deleteDoc(doc(db, 'users', uid, 'subscriptions', subId));
}

// ── Anak (Children) ───────────────────────────────────────────────────────────

export interface Child {
  id?: string;
  name: string;
  school_name: string | null;
  grade: string | null;
  spp_amount: number;
  spp_due_day: number;
  app_category: AppCategory;
}

export async function getChildren(uid: string): Promise<Child[]> {
  const snap = await getDocs(subCol(uid, 'children'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Child));
}

export async function addChild(uid: string, child: Omit<Child, 'id'>) {
  return addDoc(subCol(uid, 'children'), child);
}

export async function deleteChild(uid: string, childId: string) {
  await deleteDoc(doc(db, 'users', uid, 'children', childId));
}

// ── UMKM: Bahan Baku (Materials) ─────────────────────────────────────────────

export interface Material {
  id?: string;
  name: string;
  unit: string;
  unit_price: number;
  stock_qty: number;
}

export async function getMaterials(uid: string): Promise<Material[]> {
  const snap = await getDocs(subCol(uid, 'materials'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Material));
}

export async function addMaterial(uid: string, material: Omit<Material, 'id'>) {
  return addDoc(subCol(uid, 'materials'), { ...material, created_at: serverTimestamp() });
}

export async function updateMaterial(uid: string, materialId: string, data: Partial<Material>) {
  await updateDoc(doc(db, 'users', uid, 'materials', materialId), data as DocumentData);
}

// ── UMKM: Produk (Products) ───────────────────────────────────────────────────

export interface Product {
  id?: string;
  name: string;
  production_cost: number;
  target_margin_pct: number;
  selling_price: number | null;
}

export async function getProducts(uid: string): Promise<Product[]> {
  const snap = await getDocs(subCol(uid, 'products'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
}

export async function addProduct(uid: string, product: Omit<Product, 'id'>) {
  return addDoc(subCol(uid, 'products'), { ...product, created_at: serverTimestamp() });
}

// ── UMKM: Utang & Piutang ─────────────────────────────────────────────────────

export interface ReceivablePayable {
  id?: string;
  type: 'receivable' | 'payable';
  party_name: string;
  amount: number;
  due_date: string | null;
  note: string | null;
  is_settled: boolean;
  paid_amount: number;
}

export async function getReceivablesPayables(uid: string): Promise<ReceivablePayable[]> {
  const snap = await getDocs(subCol(uid, 'receivables_payables'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReceivablePayable));
}

export async function addReceivablePayable(uid: string, rp: Omit<ReceivablePayable, 'id'>) {
  return addDoc(subCol(uid, 'receivables_payables'), { ...rp, created_at: serverTimestamp() });
}

export async function updateReceivablePayable(uid: string, rpId: string, data: Partial<ReceivablePayable>) {
  await updateDoc(doc(db, 'users', uid, 'receivables_payables', rpId), data as DocumentData);
}
