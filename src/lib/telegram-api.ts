import { fetchApi } from '@/lib/api';

export const telegramApi = {
  getDepartments: (params?: { page?: number; per_page?: number; exam_category_id?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return fetchApi<any>(`/admin/telegram/departments?${query}`);
  },

  updateSettings: (deptId: string, settings: any) => fetchApi<any>(`/admin/telegram/departments/${deptId}/settings`, {
    method: 'POST',
    body: JSON.stringify(settings)
  }),

  testConnection: (deptId: string) => fetchApi<any>(`/admin/telegram/departments/${deptId}/test`, {
    method: 'POST'
  }),

  getPosts: () => fetchApi<any>('/admin/telegram/posts'),

  retryPost: (postId: string) => fetchApi<any>(`/admin/telegram/posts/${postId}/retry`, {
    method: 'POST'
  }),
  
  getNotificationHistory: (params: { page?: number; per_page?: number }) => {
    const query = new URLSearchParams(params as any).toString();
    return fetchApi<any>(`/admin/telegram/notifications?${query}`);
  },

  retryNotification: (notificationId: string) => fetchApi<any>(`/admin/telegram/notifications/${notificationId}/retry`, {
    method: 'POST'
  }),
};
