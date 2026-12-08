import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

function isConfiguredValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return Boolean(trimmed && !trimmed.startsWith('your-') && !trimmed.startsWith('YOUR_'));
}

// Akses env var secara statis agar Next.js melakukan inline dengan benar di client bundle.
const rawConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ?? '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() ?? '',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() ?? '',
};

const REQUIRED_ENV_PAIRS: ReadonlyArray<[string, string]> = [
  ['NEXT_PUBLIC_FIREBASE_API_KEY', rawConfig.apiKey],
  ['NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN', rawConfig.authDomain],
  ['NEXT_PUBLIC_FIREBASE_PROJECT_ID', rawConfig.projectId],
  ['NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET', rawConfig.storageBucket],
  ['NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', rawConfig.messagingSenderId],
  ['NEXT_PUBLIC_FIREBASE_APP_ID', rawConfig.appId],
];

export const missingFirebaseConfigKeys: string[] = REQUIRED_ENV_PAIRS
  .filter(([, val]) => !isConfiguredValue(val))
  .map(([key]) => key);

export const isFirebaseConfigured = missingFirebaseConfigKeys.length === 0;

const firebaseConfig: FirebaseOptions = {
  apiKey: rawConfig.apiKey,
  authDomain: rawConfig.authDomain,
  projectId: rawConfig.projectId,
  storageBucket: rawConfig.storageBucket,
  messagingSenderId: rawConfig.messagingSenderId,
  appId: rawConfig.appId,
  ...(isConfiguredValue(rawConfig.measurementId) ? { measurementId: rawConfig.measurementId } : {}),
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } catch (err) {
    console.warn('[Firebase] Gagal inisialisasi Firebase Client SDK:', err);
    app = null;
    auth = null;
    db = null;
    storage = null;
  }
} else if (typeof window !== 'undefined') {
  console.warn(
    `[Firebase] Konfigurasi belum lengkap (${missingFirebaseConfigKeys.join(', ')}). Fitur autentikasi & sync cloud dinonaktifkan.`
  );
}

export { app, auth, db, storage };

// Analytics hanya di browser ketika Firebase siap
export const analytics =
  typeof window !== 'undefined' && app
    ? isSupported()
        .then((ok) => (ok && app ? getAnalytics(app) : null))
        .catch(() => null)
    : Promise.resolve(null);

export default app;
