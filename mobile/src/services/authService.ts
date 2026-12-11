import { AuthResponse } from '../types';
import { request } from './api';
import { tokenStore } from './tokenStore';

async function storeSession(r: AuthResponse) {
  await tokenStore.set(r.access_token, r.refresh_token);
  return r.user;
}

export const authService = {
  async register(email: string, password: string, name: string) {
    const r = await request<AuthResponse>('/auth/register', {
      method: 'POST', auth: false, body: { email, password, name: name || null },
    });
    return storeSession(r);
  },
  async login(email: string, password: string) {
    const r = await request<AuthResponse>('/auth/login', { method: 'POST', auth: false, body: { email, password } });
    return storeSession(r);
  },
  async logout() {
    try {
      await request<void>('/auth/logout', { method: 'POST' });
    } catch {
      /* even if the server is unreachable, we still sign out locally */
    }
    await tokenStore.clear();
  },
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', { method: 'POST', auth: false, body: { email } }),
  resetPassword: (token: string, new_password: string) =>
    request<{ message: string }>('/auth/reset-password', { method: 'POST', auth: false, body: { token, new_password } }),
};
