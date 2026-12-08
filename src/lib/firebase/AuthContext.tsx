'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from './config';
import { signOut as firebaseSignOutHelper } from './auth';
import { resetIfOutdated } from './resetUserData';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isConfigured: isFirebaseConfigured,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(auth));

  useEffect(() => {
    if (!auth) {
      setUser(null);
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setLoading(false);

        // Reset data lama (dummy) saat user login — hanya berjalan sekali per versi
        if (u) {
          resetIfOutdated();
        }
      },
      (err) => {
        console.warn('[AuthContext] Error memantau status autentikasi:', err);
        setUser(null);
        setLoading(false);
      }
    );
    return unsub;
  }, []);

  const logout = useCallback(async () => {
    try {
      await firebaseSignOutHelper();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, isConfigured: isFirebaseConfigured, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
