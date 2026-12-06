/**
 * Firebase Admin SDK — singleton untuk server-side only.
 * Menggunakan modular import (firebase-admin v13, kompatibel Node 18/20/22+).
 */
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';

let adminDb: Firestore | null = null;
let adminAuth: Auth | null = null;

function normalizePrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
}

function ensureInitialized(): void {
  if (getApps().length > 0) return;

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY ?? '');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin env vars tidak lengkap. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY di Vercel.'
    );
  }

  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });
}

export function getAdminDb(): Firestore {
  ensureInitialized();
  if (!adminDb) adminDb = getFirestore();
  return adminDb;
}

export function getAdminAuth(): Auth {
  ensureInitialized();
  if (!adminAuth) adminAuth = getAuth();
  return adminAuth;
}

/**
 * Ubah error teknis Firestore/Firebase Admin menjadi pesan yang jelas bagi user/developer.
 */
export function formatAdminError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: unknown })?.code;

  if (code === 7 || /PERMISSION_DENIED|Missing or insufficient permissions/i.test(msg)) {
    return (
      'Service Account Firebase Admin belum memiliki izin akses Firestore (PERMISSION_DENIED). ' +
      'Tambahkan role "Cloud Datastore User" (roles/datastore.user) ke service account di Google Cloud Console IAM.'
    );
  }
  return msg;
}
