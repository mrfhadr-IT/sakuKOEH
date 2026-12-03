/**
 * Firebase Admin SDK — singleton untuk server-side only.
 * Pakai firebase-admin v11 (CommonJS compatible).
 */
import * as admin from 'firebase-admin';

let initialized = false;

function initAdmin() {
  if (initialized || admin.apps.length > 0) {
    initialized = true;
    return;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  // Vercel menyimpan \\n literal — ubah ke newline asli
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin env vars tidak lengkap. Pastikan FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY sudah diset.'
    );
  }

  admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    projectId,
  });

  initialized = true;
}

export function getAdminDb(): admin.firestore.Firestore {
  initAdmin();
  return admin.firestore();
}

export function getAdminAuth(): admin.auth.Auth {
  initAdmin();
  return admin.auth();
}
