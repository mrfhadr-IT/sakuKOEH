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
  type User,
} from 'firebase/auth';
import { auth } from './config';
import { createUserProfile } from './db';

const googleProvider = new GoogleAuthProvider();

// ── Email + Password ──────────────────────────────────────────────────────────

export async function signInWithEmail(email: string, password: string) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return user;
}

export async function signUpWithEmail(email: string, password: string, fullName: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: fullName });
  // Buat profil di Firestore
  await createUserProfile(user.uid, { full_name: fullName, email });
  return user;
}

// ── Google OAuth ──────────────────────────────────────────────────────────────

export async function signInWithGoogle() {
  const { user } = await signInWithPopup(auth, googleProvider);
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
  await firebaseSignOut(auth);
}

/**
 * Perbarui profil Firebase Auth (displayName & photoURL jika berupa URL standar)
 * sekaligus metadata di Firestore (`users/{uid}`).
 */
export async function updateAccountProfile(params: {
  full_name: string;
  nickname?: string | null;
  phone?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;

  const trimmedName = params.full_name.trim() || currentUser.displayName || 'Pengguna';
  const authUpdate: { displayName?: string; photoURL?: string | null } = {
    displayName: trimmedName,
  };

  // Firebase Auth photoURL hanya menerima URL http(s) standar (bukan data URI/preset)
  if (params.avatar_url === null) {
    authUpdate.photoURL = '';
  } else if (
    typeof params.avatar_url === 'string' &&
    /^https?:\/\//i.test(params.avatar_url) &&
    params.avatar_url.length < 1800
  ) {
    authUpdate.photoURL = params.avatar_url;
  }

  await updateProfile(currentUser, authUpdate);
  const { updateUserProfile } = await import('./db');
  await updateUserProfile(currentUser.uid, {
    full_name: trimmedName,
    nickname: params.nickname?.trim() || null,
    phone: params.phone?.trim() || null,
    bio: params.bio?.trim() || null,
    avatar_url: params.avatar_url ?? null,
    email: currentUser.email ?? '',
  });
  await currentUser.reload().catch(() => {});
  return auth.currentUser;
}

// ── Auth State ────────────────────────────────────────────────────────────────

export function getCurrentUser(): Promise<User | null> {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

export { onAuthStateChanged };
