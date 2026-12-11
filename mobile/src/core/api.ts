export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
};

let sessionRevision = 0;
const listeners = new Set<(path: string) => void>();
export const getSessionRevision = () => sessionRevision;
export const advanceSessionRevision = () => { sessionRevision += 1; };

export function onUnauthorized(listener: (path: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!base || !/^https?:\/\/[^/?#]+\/api$/.test(base)) {
    throw new ApiError(0, 'Kiểm tra EXPO_PUBLIC_API_URL trong mobile/.env.', 'CONFIG');
  }
  const pathname = path.split('?')[0];
  if (!pathname.startsWith('/') || pathname.startsWith('//') || /^\/api(?:\/|$)/.test(pathname)) {
    throw new ApiError(0, 'Đường dẫn API không hợp lệ.', 'PATH');
  }
  const controller = new AbortController();
  const revision = getSessionRevision();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 12000);
  try {
    const response = await fetch(base + path, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body === undefined ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
    // Requests from a previous session must not sign out a newly verified user.
    if (response.status === 401 && revision === getSessionRevision() &&
        pathname !== '/auth/login' && pathname !== '/auth/logout') {
      listeners.forEach(listener => listener(pathname));
    }
    if (response.status === 204) return undefined as T;
    let data;
    try {
      data = await response.json();
    } catch {
      if (controller.signal.aborted) throw new ApiError(0, 'Hết thời gian chờ.', 'TIMEOUT');
      throw new ApiError(response.status, 'Phản hồi không phải JSON hợp lệ.', 'INVALID_JSON');
    }
    if (!response.ok) {
      throw new ApiError(response.status, typeof data?.error === 'string' ? data.error :
        typeof data?.message === 'string' ? data.message : `Máy chủ trả về HTTP ${response.status}.`,
        typeof data?.code === 'string' ? data.code : undefined);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError(0, 'Hết thời gian chờ.', 'TIMEOUT');
    throw new ApiError(0, 'Không thể kết nối máy chủ. Kiểm tra Wi-Fi và địa chỉ API.', 'NETWORK');
  } finally {
    clearTimeout(timeout);
  }
}
