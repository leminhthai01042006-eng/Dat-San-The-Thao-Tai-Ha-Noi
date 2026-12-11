import { createContext, useContext, useState, useEffect, type PropsWithChildren } from 'react';
import { ApiError, onUnauthorized, request } from './api';

export type AppUser = { user_id: number; full_name: string; email: string; role: 'USER' };
export type AuthContextValue = {
  user: AppUser | null;
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
};

const Context = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => onUnauthorized(() => setUser(null)), []);

  async function refreshUser() {
    setLoading(true);
    try {
      const me = await request<AppUser & { role: string }>('/auth/me');
      if (me.role !== 'USER') throw new ApiError(403, 'Ứng dụng dành cho người chơi.');
      setUser(me);
    } catch (error) {
      setUser(null);
      if (!(error instanceof ApiError && error.status === 401)) throw error;
    } finally {
      setLoading(false);
    }
  }
  async function signIn() {
    throw new ApiError(0, 'Đăng nhập sẽ có trong giai đoạn tài khoản.', 'AUTH_PENDING');
  }
  async function signOut() {
    await request('/auth/logout', { method: 'POST' });
    setUser(null);
  }
  return <Context.Provider value={{ user, loading, signIn, signOut, refreshUser }}>
    {children}
  </Context.Provider>;
}

export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('useAuth cần nằm trong AuthProvider.');
  return value;
}
