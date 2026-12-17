'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './config';
import { getUserProfile, type UserProfile } from './db';
import { resetIfOutdated } from './resetUserData';
import {
  PROFILE_UPDATED_EVENT,
  readLocalProfile,
  writeLocalProfile,
} from '@/lib/profile/profileHelpers';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
});

function buildLocalFallbackProfile(u: User | null): UserProfile | null {
  const local = readLocalProfile();
  if (!u && !local) return null;
  return {
    full_name: local?.full_name || u?.displayName || 'Sobat SakuKOEH',
    nickname: local?.nickname || null,
    email: u?.email || '',
    phone: local?.phone || null,
    bio: local?.bio || null,
    avatar_url: local?.avatar_url !== undefined ? local.avatar_url : u?.photoURL ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfileForUser = useCallback(async (currentUser: User | null) => {
    const localFallback = buildLocalFallbackProfile(currentUser);
    if (!currentUser) {
      setProfile(localFallback);
      return;
    }

    try {
      const remote = await getUserProfile(currentUser.uid);
      if (remote) {
        const merged: UserProfile = {
          ...remote,
          full_name: remote.full_name || currentUser.displayName || localFallback?.full_name || 'Pengguna',
          email: remote.email || currentUser.email || '',
          avatar_url:
            remote.avatar_url !== undefined
              ? remote.avatar_url
              : currentUser.photoURL ?? localFallback?.avatar_url ?? null,
        };
        setProfile(merged);
        writeLocalProfile({
          full_name: merged.full_name,
          nickname: merged.nickname || '',
          phone: merged.phone || '',
          bio: merged.bio || '',
          avatar_url: merged.avatar_url ?? null,
        });
      } else {
        setProfile(localFallback);
      }
    } catch {
      setProfile(localFallback);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const current = auth.currentUser;
    setUser(current);
    await loadProfileForUser(current);
  }, [loadProfileForUser]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);

      // Reset data lama (dummy) saat user login — hanya berjalan sekali per versi
      if (u) {
        resetIfOutdated();
      }
      void loadProfileForUser(u);
    });

    const handleLocalUpdate = () => {
      setUser(auth.currentUser);
      setProfile((prev) => {
        const local = readLocalProfile();
        if (!local) return prev;
        return {
          full_name: local.full_name || auth.currentUser?.displayName || prev?.full_name || 'Sobat SakuKOEH',
          nickname: local.nickname || null,
          email: auth.currentUser?.email || prev?.email || '',
          phone: local.phone || null,
          bio: local.bio || null,
          avatar_url: local.avatar_url ?? null,
          active_category: prev?.active_category ?? null,
        };
      });
    };

    window.addEventListener(PROFILE_UPDATED_EVENT, handleLocalUpdate);
    return () => {
      unsub();
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleLocalUpdate);
    };
  }, [loadProfileForUser]);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
