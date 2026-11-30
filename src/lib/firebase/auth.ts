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
