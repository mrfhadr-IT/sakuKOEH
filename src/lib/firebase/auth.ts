/**
 * Firebase Auth helpers — pengganti lib/supabase/client.ts untuk autentikasi.
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './config';
import { createUserProfile } from './db';

const googleProvider = new GoogleAuthProvider();

const SESSION_LOCAL_KEYS = [
  'sakukita.active_category',
  'sakukita.owned_categories',
  'sakukita.local_user',
];

function requireAuth(): Auth {
  if (!auth || !isFirebaseConfigured) {
    const err = new Error(
      'Konfigurasi Firebase belum lengkap. Isi variabel NEXT_PUBLIC_FIREBASE_* di .env.local.'
    ) as Error & { code?: string };
    err.code = 'auth/not-configured';
    throw err;
  }
  return auth;
}

/** Bersihkan state sesi pengguna di browser (localStorage & sessionStorage). */
export function clearClientSession(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of SESSION_LOCAL_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
}

// ── Email + Password ──────────────────────────────────────────────────────────

export async function signInWithEmail(email: string, password: string) {
  const { user } = await signInWithEmailAndPassword(requireAuth(), email, password);
  return user;
}

export async function signUpWithEmail(email: string, password: string, fullName: string) {
  const { user } = await createUserWithEmailAndPassword(requireAuth(), email, password);
  await updateProfile(user, { displayName: fullName });
  // Buat profil di Firestore
  await createUserProfile(user.uid, { full_name: fullName, email });
  return user;
}

// ── Google OAuth ──────────────────────────────────────────────────────────────

export async function signInWithGoogle() {
  const { user } = await signInWithPopup(requireAuth(), googleProvider);
  // Buat profil jika belum ada (login pertama kali)
  await createUserProfile(user.uid, {
    full_name: user.displayName ?? 'Pengguna',
    email: user.email ?? '',
    avatar_url: user.photoURL ?? null,
  });
  return user;
}

// ── Sign Out ──────────────────────────────────────────────────────────────────

export async function signOut() {
  try {
    if (auth) {
      await firebaseSignOut(auth);
    }
  } finally {
    clearClientSession();
  }
}

// ── Auth State ────────────────────────────────────────────────────────────────

export function getCurrentUser(): Promise<User | null> {
  if (!auth) return Promise.resolve(null);
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(
      auth!,
      (user) => {
        unsub();
        resolve(user);
      },
      () => {
        unsub();
        resolve(null);
      }
    );
  });
}

export { onAuthStateChanged };
