import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, setSessionExpiredHandler } from '../services/api';
import { authService } from '../services/authService';
import { tokenStore } from '../services/tokenStore';
import { userService } from '../services/userService';
import { Me } from '../types';

type Status = 'loading' | 'signedOut' | 'signedIn' | 'offline';

interface AuthValue {
  status: Status;
  user: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  applyUser: (me: Me) => void;
  retryBoot: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<Me | null>(null);

  const boot = useCallback(async () => {
    setStatus('loading');
    await tokenStore.load();
    if (!tokenStore.getAccess() && !tokenStore.getRefresh()) {
      setStatus('signedOut');
      return;
    }
    try {
      setUser(await userService.getMe());
      setStatus('signedIn');
    } catch (e) {
      if (e instanceof ApiError && e.status === 0) {
        setStatus('offline'); // keep the stored session; let the user retry
        return;
      }
      await tokenStore.clear();
      setStatus('signedOut');
    }
  }, []);

  useEffect(() => {
    boot();
    setSessionExpiredHandler(() => {
      setUser(null);
      setStatus('signedOut');
    });
    return () => setSessionExpiredHandler(null);
  }, [boot]);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      signIn: async (email, password) => {
        setUser(await authService.login(email.trim(), password));
        setStatus('signedIn');
      },
      signUp: async (email, password, name) => {
        setUser(await authService.register(email.trim(), password, name.trim()));
        setStatus('signedIn');
      },
      signOut: async () => {
        await authService.logout();
        setUser(null);
        setStatus('signedOut');
      },
      deleteAccount: async () => {
        await userService.deleteAccount();
        await tokenStore.clear();
        setUser(null);
        setStatus('signedOut');
      },
      applyUser: setUser,
      retryBoot: boot,
    }),
    [status, user, boot],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
