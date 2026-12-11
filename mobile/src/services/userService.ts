import { Goals, Me, PreferencesPatch } from '../types';
import { request } from './api';

export const userService = {
  getMe: () => request<Me>('/users/me'),
  updateName: (name: string) => request<Me>('/users/me', { method: 'PATCH', body: { name } }),
  updatePreferences: (patch: PreferencesPatch) => request<Me>('/users/me/preferences', { method: 'PATCH', body: patch }),
  getGoals: () => request<Goals>('/users/me/goals'),
  deleteAccount: () => request<void>('/users/me', { method: 'DELETE' }),
};
