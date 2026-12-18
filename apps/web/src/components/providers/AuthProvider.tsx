'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthResponse, UserDto } from '@atelier-zero/shared-types';
import { api, errorMessage } from '@/lib/api';

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  refresh: () => Promise<UserDto | null>;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (input: { name: string; email: string; password: string }) => Promise<UserDto>;
  logout: () => Promise<void>;
  setUser: (user: UserDto | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<UserDto | null> => {
    try {
      const me = await api<UserDto>('/auth/me');
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string): Promise<UserDto> => {
    const result = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(async (input: { name: string; email: string; password: string }): Promise<UserDto> => {
    const result = await api<AuthResponse>('/auth/register', { method: 'POST', body: input });
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch (error) {
      // Even if the API is unreachable, clear local state.
      console.warn(errorMessage(error));
    }
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, refresh, login, register, logout, setUser }),
    [user, loading, refresh, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
