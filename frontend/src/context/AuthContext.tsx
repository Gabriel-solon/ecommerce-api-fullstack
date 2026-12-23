import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredSession, setStoredSession, StoredSession } from '../lib/api';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isStaffOrAdmin: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    cpfCnpj?: string;
    phone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUserFromStorage: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => getStoredSession());

  const refreshUserFromStorage = useCallback(() => {
    setSession(getStoredSession());
  }, []);

  useEffect(() => {
    const onStorage = () => refreshUserFromStorage();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refreshUserFromStorage]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.login(email, password);
    setStoredSession(data);
    setSession(data);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      cpfCnpj?: string;
      phone?: string;
    }) => {
      const data = await api.register(payload);
      setStoredSession(data);
      setSession(data);
      return data.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredSession()?.accessToken) {
        await api.logout();
      }
    } catch {
      // ignore if token already expired
    } finally {
      setStoredSession(null);
      setSession(null);
    }
  }, []);

  const user = session?.user ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isStaffOrAdmin: user?.role === 'STAFF' || user?.role === 'ADMIN',
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        logout,
        refreshUserFromStorage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
