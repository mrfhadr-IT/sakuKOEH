/**
 * Repository Firestore scoped per user untuk bot Telegram.
 * Semua query wajib disertai uid.
 */
import { getAdminDb } from '@/lib/firebase/admin';
import type { QueryDocumentSnapshot } from 'firebase-admin/firestore';
import type { AppCategory } from '@/types/database';

function userCol(uid: string, col: string) {
  return getAdminDb().collection('users').doc(uid).collection(col);
}

// ── Profil ────────────────────────────────────────────────────────────────────

export interface BotUserProfile {
  full_name: string;
  active_category: AppCategory | null;
}

export async function getBotUserProfile(uid: string): Promise<BotUserProfile | null> {
  const snap = await getAdminDb().collection('users').doc(uid).get();
  if (!snap.exists) return null;
  return snap.data() as BotUserProfile;
}

// ── Wallet ────────────────────────────────────────────────────────────────────

export interface BotWallet {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet';
  balance: number;
  app_category: AppCategory;
}

export async function getBotWallets(uid: string, category: AppCategory): Promise<BotWallet[]> {
  const snap = await userCol(uid, 'wallets').where('app_category', '==', category).get();
  return snap.docs.map((d: QueryDocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<BotWallet, 'id'>) }));
}

// ── Transaksi ─────────────────────────────────────────────────────────────────

export interface BotTransaction {
  id: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  note: string | null;
  category_id: string | null;
  wallet_id: string;
  to_wallet_id?: string | null;
  app_category: AppCategory;
  transaction_date: string;
  source?: 'web' | 'telegram';
}

export async function addBotTransaction(uid: string, tx: Omit<BotTransaction, 'id'>): Promise<string> {
  const col = userCol(uid, 'transactions');
  const ref = await col.add({ ...tx, source: 'telegram', created_at: new Date() });

  const walletRef = userCol(uid, 'wallets').doc(tx.wallet_id);
  const walletSnap = await walletRef.get();
  if (walletSnap.exists) {
    const cur = (walletSnap.data() as { balance: number }).balance;
    const delta = tx.type === 'income' ? tx.amount : -tx.amount;
    await walletRef.update({ balance: cur + delta });
  }

  if (tx.type === 'transfer' && tx.to_wallet_id) {
    const toRef = userCol(uid, 'wallets').doc(tx.to_wallet_id);
    const toSnap = await toRef.get();
    if (toSnap.exists) {
      const toBalance = (toSnap.data() as { balance: number }).balance;
      await toRef.update({ balance: toBalance + tx.amount });
    }
  }

  return ref.id;
}

export async function getRecentTransactions(uid: string, category: AppCategory, limitCount = 10): Promise<BotTransaction[]> {
  // Pakai single-field filter (app_category) lalu urutkan di memori agar tidak butuh composite index Firestore
  const snap = await userCol(uid, 'transactions')
    .where('app_category', '==', category)
    .get();
  const rows = snap.docs.map((d: QueryDocumentSnapshot) => {
    const data = d.data() as Omit<BotTransaction, 'id'> & { created_at?: { toMillis?: () => number } | Date };
    return {
      id: d.id,
      ...data,
      _sortTs:
        data.created_at instanceof Date
          ? data.created_at.getTime()
          : data.created_at?.toMillis?.() ?? Date.parse(data.transaction_date || '1970-01-01'),
    };
  });
  rows.sort((a, b) => b._sortTs - a._sortTs);
  return rows.slice(0, limitCount).map(({ _sortTs: _, ...tx }) => tx);
}

export async function getTransactionsByDateRange(
  uid: string, category: AppCategory, fromDate: string, toDate: string
): Promise<BotTransaction[]> {
  // Single-field range query pada transaction_date lalu filter app_category di memori (tanpa composite index)
  const snap = await userCol(uid, 'transactions')
    .where('transaction_date', '>=', fromDate)
    .where('transaction_date', '<=', toDate)
    .orderBy('transaction_date', 'desc')
    .get();
  return snap.docs
    .map((d: QueryDocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<BotTransaction, 'id'>) }))
    .filter((tx) => tx.app_category === category);
}

export async function deleteBotTransaction(uid: string, txId: string): Promise<BotTransaction | null> {
  const txRef = userCol(uid, 'transactions').doc(txId);
  const txSnap = await txRef.get();
  if (!txSnap.exists) return null;

  const tx = { id: txId, ...(txSnap.data() as Omit<BotTransaction, 'id'>) };
  const walletRef = userCol(uid, 'wallets').doc(tx.wallet_id);
  const walletSnap = await walletRef.get();
  if (walletSnap.exists) {
    const cur = (walletSnap.data() as { balance: number }).balance;
    const delta = tx.type === 'income' ? -tx.amount : tx.amount;
    await walletRef.update({ balance: cur + delta });
  }
  await txRef.delete();
  return tx;
}

// ── Budget ────────────────────────────────────────────────────────────────────

export interface BotBudget {
  id: string;
  category_name: string;
  limit_amount: number;
  app_category: AppCategory;
}

export async function getBotBudgets(uid: string, category: AppCategory): Promise<BotBudget[]> {
  const snap = await userCol(uid, 'budgets').where('app_category', '==', category).get();
  return snap.docs.map((d: QueryDocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<BotBudget, 'id'>) }));
}

// ── Anak / SPP ────────────────────────────────────────────────────────────────

export interface BotChild {
  id: string;
  name: string;
  school_name: string | null;
  spp_amount: number;
  spp_due_day: number;
}

export async function getBotChildren(uid: string): Promise<BotChild[]> {
  const snap = await userCol(uid, 'children').get();
  return snap.docs.map((d: QueryDocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<BotChild, 'id'>) }));
}

// ── Idempoten update_id ───────────────────────────────────────────────────────

const UPDATE_TTL_MS = 48 * 60 * 60 * 1000;

export async function isUpdateProcessed(updateId: number): Promise<boolean> {
  const db = getAdminDb();
  const snap = await db.collection('telegram_processed_updates').doc(String(updateId)).get();
  return snap.exists;
}

export async function markUpdateProcessed(updateId: number): Promise<void> {
  const db = getAdminDb();
  await db.collection('telegram_processed_updates').doc(String(updateId)).set({
    expiresAt: new Date(Date.now() + UPDATE_TTL_MS),
  });
}
