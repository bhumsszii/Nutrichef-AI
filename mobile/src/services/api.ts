import { Platform } from 'react-native';
import { AuthResponse } from '../types';
import { tokenStore } from './tokenStore';

const DEFAULT_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_URL).replace(/\/$/, '');
console.log('NutriChef API URL:', API_URL);
const TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(fn: (() => void) | null) {
  onSessionExpired = fn;
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean; // default true
  timeoutMs?: number; // default 20s; AI endpoints pass a longer one
}

async function rawRequest<T>(path: string, opts: Options, token: string | null): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') {
      throw new ApiError(0, 'timeout', 'The server took too long to respond. Please try again.');
    }
    throw new ApiError(0, 'network', "Can't reach NutriChef. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error?.code ?? 'http_error',
      data?.error?.message ?? 'Something went wrong. Please try again.',
    );
  }
  return data as T;
}

// Several requests can hit an expired token at once; only one refresh should run.
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  try {
    const r = await rawRequest<AuthResponse>('/auth/refresh', { method: 'POST', body: { refresh_token: refresh } }, null);
    await tokenStore.set(r.access_token, r.refresh_token);
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) throw e; // offline: keep the session, just fail this request
    return false;
  }
}

export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const useAuth = opts.auth !== false;
  try {
    return await rawRequest<T>(path, opts, useAuth ? tokenStore.getAccess() : null);
  } catch (e) {
    const expired = e instanceof ApiError && e.status === 401 && ['token_expired', 'invalid_token'].includes(e.code);
    if (!useAuth || !expired) throw e;

    refreshing = refreshing ?? refreshTokens().finally(() => (refreshing = null));
    if (await refreshing) return rawRequest<T>(path, opts, tokenStore.getAccess());

    await tokenStore.clear();
    onSessionExpired?.();
    throw e;
  }
}
