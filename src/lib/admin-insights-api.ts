import { fetchApi } from '@/lib/api';

export const adminInsightsApi = {
  dashboard: () => fetchApi<any>('/admin/insights/dashboard'),
  switches: () => fetchApi<any>('/admin/insights/switches'),
  examResults: () => fetchApi<any>('/admin/insights/exam-results'),
  attemptQuality: () => fetchApi<any>('/admin/insights/attempt-quality'),
};
