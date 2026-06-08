'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, clearTokens, getAccessToken, setTokens } from './api';
import type { AuthResponse, AuthUser } from './types';

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadMe() {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api<AuthUser>('/users/me');
      setUser(me);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAuth(res: AuthResponse) {
    setTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
  }

  const value: AuthState = {
    user,
    loading,
    login: async (username, password) => {
      const res = await api<AuthResponse>('/auth/login', {
        method: 'POST',
        auth: false,
        body: { username, password },
      });
      await handleAuth(res);
    },
    register: async (username, password, displayName) => {
      const res = await api<AuthResponse>('/auth/register', {
        method: 'POST',
        auth: false,
        body: { username, password, displayName },
      });
      await handleAuth(res);
    },
    logout: () => {
      clearTokens();
      setUser(null);
    },
    refreshUser: loadMe,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
