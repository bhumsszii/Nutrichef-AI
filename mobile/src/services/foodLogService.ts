import { request } from './api';
import {
  DailyLogResponse,
  FoodLogCreatePayload,
  FoodLogEntry,
  FoodLogUpdatePayload,
  WeeklyAnalyticsResponse,
} from '../types/foodLog';
import { Goals } from '../types';

export const foodLogService = {
  getDailyLog(date?: string): Promise<DailyLogResponse> {
    const q = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<DailyLogResponse>(`/food-log${q}`);
  },

  createEntry(payload: FoodLogCreatePayload): Promise<FoodLogEntry> {
    return request<FoodLogEntry>('/food-log', {
      method: 'POST',
      body: payload,
    });
  },

  updateEntry(id: number, payload: FoodLogUpdatePayload): Promise<FoodLogEntry> {
    return request<FoodLogEntry>(`/food-log/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  deleteEntry(id: number): Promise<void> {
    return request<void>(`/food-log/${id}`, {
      method: 'DELETE',
    });
  },

  getWeeklyAnalytics(endDate?: string): Promise<WeeklyAnalyticsResponse> {
    const q = endDate ? `?end_date=${encodeURIComponent(endDate)}` : '';
    return request<WeeklyAnalyticsResponse>(`/food-log/weekly${q}`);
  },

  updateGoals(goals: Partial<Goals>): Promise<Goals> {
    return request<Goals>('/food-log/goals', {
      method: 'PUT',
      body: goals,
    });
  },
};
