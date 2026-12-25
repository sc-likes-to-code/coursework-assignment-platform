import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // `home` is the landing path the API chose for this user's role.
  const [session, setSession] = useState({ user: null, home: '/login' });
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const start = (data) => setSession({ user: data.user, home: data.redirectTo });

  const logout = useCallback(() => {
    tokenStore.clear();
    setSession({ user: null, home: '/login' });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    api
      .get('/auth/me')
      .then(start)
      .catch((err) => { if (err.status) tokenStore.clear(); }) // keep the token if we're only offline
      .finally(() => setLoading(false));
  }, [logout]);

  const authenticate = useCallback(async (path, payload) => {
    const data = await api.post(path, payload);
    tokenStore.set(data.token);
    start(data);
  }, []);

  const value = useMemo(
    () => ({
      ...session,
      loading,
      login: (values) => authenticate('/auth/login', values),
      register: (values) => authenticate('/auth/register', values),
      logout,
    }),
    [session, loading, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
