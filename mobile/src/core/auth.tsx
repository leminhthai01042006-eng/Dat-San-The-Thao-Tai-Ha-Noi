import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { advanceSessionRevision, ApiError, getSessionRevision, onUnauthorized, request } from './api';

export type AppUser = { user_id: number; full_name: string; email: string; role: 'USER' };
export type AuthContextValue = {
  user: AppUser | null;
  loading: boolean;
  initializing: boolean;
  sessionMessage: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
};

const Context = createContext<AuthContextValue | null>(null);
const logout = () => request('/auth/logout', { method: 'POST' });

function playerFrom(data: unknown): AppUser {
  if (typeof data !== 'object' || data === null || !('role' in data)) {
    throw new ApiError(502, 'Máy chủ trả về thông tin tài khoản không hợp lệ.');
  }
  if (data.role !== 'USER') {
    throw new ApiError(403, 'Sportdi trên điện thoại chỉ dành cho người chơi. Chủ sân và quản trị viên vui lòng sử dụng Web.', 'APP_ROLE_FORBIDDEN');
  }
  if (!('user_id' in data) || typeof data.user_id !== 'number' || !Number.isSafeInteger(data.user_id) || data.user_id <= 0 ||
      !('full_name' in data) || typeof data.full_name !== 'string' ||
      !('email' in data) || typeof data.email !== 'string') {
    throw new ApiError(502, 'Máy chủ trả về thông tin tài khoản không hợp lệ.');
  }
  return { user_id: data.user_id, full_name: data.full_name, email: data.email, role: data.role };
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const busy = useRef(false);
  const cleanup = useRef<Promise<unknown> | null>(null);
  const initialCheck = useRef<Promise<void> | null>(null);

  const clearSession = useCallback((reason: string | null) => {
    advanceSessionRevision();
    setUser(null);
    if (reason) setSessionMessage(reason);
    // Express clears the httpOnly cookie. The app discards its user even if the network fails.
    cleanup.current ??= logout().catch(() => undefined).finally(() => { cleanup.current = null; });
    return cleanup.current;
  }, []);

  const runAuth = useCallback(async (operation: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setSessionMessage(null);
    try {
      await operation();
    } finally {
      setLoading(false);
      busy.current = false;
    }
  }, []);

  const refreshUser = useCallback(() => runAuth(async () => {
    await cleanup.current;
    const revision = getSessionRevision();
    try {
      const me = playerFrom(await request<unknown>('/auth/me'));
      if (revision === getSessionRevision()) setUser(me);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return;
      if (error instanceof ApiError && error.code === 'APP_ROLE_FORBIDDEN') {
        await clearSession(error.message);
      }
      throw error;
    }
  }), [clearSession, runAuth]);

  useEffect(() => onUnauthorized((path) => {
    void clearSession(path === '/auth/me' && busy.current ? null : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }), [clearSession]);

  useEffect(() => {
    let mounted = true;
    initialCheck.current ??= refreshUser();
    void initialCheck.current.catch((error: unknown) => {
      if (mounted) setSessionMessage(error instanceof Error ? error.message : 'Không thể kiểm tra phiên đăng nhập.');
    }).finally(() => {
      if (mounted) setInitializing(false);
    });
    return () => { mounted = false; };
  }, [refreshUser]);

  function signIn(email: string, password: string) {
    return runAuth(async () => {
      await cleanup.current;
      advanceSessionRevision();
      await request('/auth/login', { method: 'POST', body: { email: email.trim(), password } });
      try {
        const revision = getSessionRevision();
        const me = playerFrom(await request<unknown>('/auth/me'));
        if (revision !== getSessionRevision()) {
          throw new ApiError(401, 'Phiên đăng nhập không còn hợp lệ.');
        }
        advanceSessionRevision();
        setUser(me);
      } catch (error) {
        await clearSession(null);
        if (error instanceof ApiError && error.status === 401) {
          throw new ApiError(401, 'Máy chủ đã chấp nhận đăng nhập nhưng ứng dụng chưa giữ được phiên. Hãy kiểm tra kết nối và thử lại.', 'COOKIE_SESSION_MISSING');
        }
        throw error;
      }
    });
  }

  function signOut() {
    return runAuth(async () => {
      try {
        await logout();
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      advanceSessionRevision();
      setUser(null);
    });
  }

  return <Context.Provider value={{ user, loading, initializing, sessionMessage, signIn, signOut, refreshUser }}>
    {children}
  </Context.Provider>;
}

export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('useAuth cần nằm trong AuthProvider.');
  return value;
}
