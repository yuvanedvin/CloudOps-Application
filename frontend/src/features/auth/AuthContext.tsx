import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { getCurrentUser, login as loginRequest, updateCurrentUser } from '../../api/auth';
import { getAccessToken, setAccessToken } from '../../api/client';
import type { User } from '../../types';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!getAccessToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const currentUser = await getCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
        }
      } catch {
        setAccessToken(null);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('cloudops:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cloudops:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginRequest(email, password);
    setAccessToken(response.access_token);
    setUser(response.user);
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (name: string) => {
    const token = getAccessToken();
    const updatedUser = await updateCurrentUser(name);
    if (token === getAccessToken()) {
      setUser(updatedUser);
    }
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, login, logout, updateProfile }),
    [user, isLoading, login, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
