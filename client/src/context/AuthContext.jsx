import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setSession } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      if (!getToken()) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const data = await api('/api/auth/me');
        if (!cancelled) setUser(data.user);
      } catch {
        setSession(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  async function signup(input) {
    const data = await api('/api/auth/signup', { method: 'POST', body: input, auth: false });
    setSession(data.token);
    setUser(data.user);
    return data.user;
  }

  async function login(input) {
    const data = await api('/api/auth/login', { method: 'POST', body: input, auth: false });
    setSession(data.token);
    setUser(data.user);
    return data.user;
  }

  async function requestCode(input) {
    return api('/api/auth/otp/request', { method: 'POST', body: input, auth: false });
  }

  async function verifyCode(input) {
    const data = await api('/api/auth/otp/verify', { method: 'POST', body: input, auth: false });
    setSession(data.token);
    setUser(data.user);
    return data.user;
  }

  async function requestPasswordReset(input) {
    return api('/api/auth/password/reset/request', { method: 'POST', body: input, auth: false });
  }

  async function resetPassword(input) {
    const data = await api('/api/auth/password/reset', { method: 'POST', body: input, auth: false });
    setSession(data.token);
    setUser(data.user);
    return data.user;
  }

  async function requestEmailChange(input) {
    return api('/api/auth/email/change/request', { method: 'POST', body: input });
  }

  async function verifyEmailChange(input) {
    const data = await api('/api/auth/email/change/verify', { method: 'POST', body: input });
    setSession(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    setSession(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signup,
        login,
        requestCode,
        verifyCode,
        requestPasswordReset,
        resetPassword,
        requestEmailChange,
        verifyEmailChange,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
