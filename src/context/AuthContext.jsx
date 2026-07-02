import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

function storedUser() {
  try {
    return JSON.parse(window.localStorage.getItem('hospitra_user') || 'null');
  } catch {
    return null;
  }
}

function dashboardPathFor(user) {
  if (!user) return '/login';
  if (user.role === 'provider') return '/provider-dashboard';
  if (user.role === 'corporate') return '/corporate-dashboard';
  if (user.role === 'admin') return '/admin-dashboard';
  if (user.role === 'doctor') return '/doctor-dashboard';
  return '/user-dashboard';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storedUser);
  const [isLoading, setIsLoading] = useState(Boolean(window.localStorage.getItem('hospitra_token')));

  useEffect(() => {
    const token = window.localStorage.getItem('hospitra_token');
    if (!token) {
      setIsLoading(false);
      return;
    }

    api.me()
      .then((data) => {
        setUser(data.user);
        window.localStorage.setItem('hospitra_user', JSON.stringify(data.user));
      })
      .catch(() => {
        window.localStorage.removeItem('hospitra_token');
        window.localStorage.removeItem('hospitra_refresh');
        window.localStorage.removeItem('hospitra_user');
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const hydrate = (data) => {
    if (!data) return;
    if (data.token) window.localStorage.setItem('hospitra_token', data.token);
    if (data.refreshToken) window.localStorage.setItem('hospitra_refresh', data.refreshToken);
    if (data.user) {
      window.localStorage.setItem('hospitra_user', JSON.stringify(data.user));
      setUser(data.user);
    }
    return data;
  };

  const login = async (credentials) => hydrate(await api.login(credentials));

  const register = async (payload) => hydrate(await api.register(payload));

  // Clears mustChangePassword on success by re-storing the returned user.
  const changePassword = async (payload) => {
    const data = await api.changePassword(payload);
    if (data?.user) {
      window.localStorage.setItem('hospitra_user', JSON.stringify(data.user));
      setUser(data.user);
    }
    return data;
  };

  const logout = async () => {
    // Fire the server-side session invalidation without blocking the UI — the
    // auth header is captured when the call starts, and local sign-out must be
    // instant even when the API is slow or unreachable.
    api.logout().catch(() => {});
    window.localStorage.removeItem('hospitra_token');
    window.localStorage.removeItem('hospitra_refresh');
    window.localStorage.removeItem('hospitra_user');
    setUser(null);
  };

  const value = useMemo(() => ({
    user,
    isLoading,
    dashboardPath: dashboardPathFor(user),
    login,
    register,
    logout,
    hydrate,
    changePassword,
  }), [user, isLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext) || {};
}
