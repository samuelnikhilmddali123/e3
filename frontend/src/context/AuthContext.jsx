import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [serverDate, setServerDate] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem('ethree_token');
    sessionStorage.removeItem('ethree_user');
    setUser(null);
    setServerDate(null);
  }, []);

  const verifySession = useCallback(async () => {
    const token = sessionStorage.getItem('ethree_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setServerDate(data.serverDate);
      sessionStorage.setItem('ethree_user', JSON.stringify(data.user));
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    verifySession();
    const onUnauthorized = () => clearSession();
    window.addEventListener('ethree:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ethree:unauthorized', onUnauthorized);
  }, [verifySession, clearSession]);

  const login = async (username, password) => {
    const { data } = await api.post('/auth/login', { username, password });
    sessionStorage.setItem('ethree_token', data.token);
    sessionStorage.setItem('ethree_user', JSON.stringify(data.user));
    setUser(data.user);
    setServerDate(data.serverDate);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider value={{ user, serverDate, loading, login, logout, refreshAuth: verifySession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
