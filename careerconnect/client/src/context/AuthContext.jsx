import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export const homeFor = (role) => ({ admin: '/admin', employer: '/recruiter', candidate: '/candidate' }[role] || '/');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

  const loadMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      setCompany(data.data.company || null);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (localStorage.getItem(TOKEN_KEY)) loadMe(); }, [loadMe]);

  const finish = (data) => {
    localStorage.setItem(TOKEN_KEY, data.data.token);
    setUser(data.data.user);
    return data.data.user;
  };
  const login = async (email, password) => { const { data } = await api.post('/auth/login', { email, password }); const u = finish(data); await loadMe(); return u; };
  const register = async (payload) => { const { data } = await api.post('/auth/register', payload); const u = finish(data); await loadMe(); return u; };
  const logout = () => { api.post('/auth/logout').catch(() => {}); localStorage.removeItem(TOKEN_KEY); setUser(null); setCompany(null); };

  return <AuthCtx.Provider value={{ user, company, loading, login, register, logout, reload: loadMe }}>{children}</AuthCtx.Provider>;
}
