'use client';

import { onAuthChange, emitAuthChange } from '@/lib/auth-state';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getJson } from '@/lib/client';
import { ENDPOINTS } from '@/lib/client';

export interface User {
  id: string;
  email: string;
  role: string;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  refetch: () => void;
  login: (userData: { user: User }) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(() => {
    getJson(ENDPOINTS.me)
      .then((data: any) => {
        setUser(data?.data?.user ?? data?.user ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.status !== 401) {
          console.error('[Auth] Failed to fetch user:', err);
        }
        setUser(null);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
  const unsubscribe = onAuthChange(refetch);

  refetch();

  return unsubscribe;
}, [refetch]);

  const login = useCallback((userData: { user: User }) => {
    setUser(userData.user);
    setLoading(false);
    emitAuthChange();
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(ENDPOINTS.logout, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore logout errors — clear local state regardless
    } finally {
      setUser(null);
      setLoading(false);
      emitAuthChange();
    }
  }, []);

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !loading && !!user,
    refetch,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
