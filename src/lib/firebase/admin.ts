/**
 * Firebase Admin SDK — singleton untuk server-side only.
 * Menggunakan modular import (firebase-admin v12+).
 */
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import type { Auth } from 'firebase-admin/auth';

let adminDb: Firestore | null = null;
let adminAuth: Auth | null = null;

function ensureInitialized(): void {
  if (getApps().length > 0) return;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  // Vercel menyimpan \\n literal — ubah ke newline asli
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin env vars tidak lengkap. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY di Vercel.'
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
