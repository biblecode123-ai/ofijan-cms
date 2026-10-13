import { fetchApi } from '@/lib/api';

export const telegramApi = {
  getDepartments: (params?: { page?: number; per_page?: number; exam_category_id?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return fetchApi<any>(`/admin/telegram/departments?${query}`);
  },

  updateSettings: (deptId: string | number, settings: any) => fetchApi<any>(`/admin/telegram/departments/${deptId}/settings`, {
    method: 'POST',
    body: JSON.stringify(settings)
  }),

  testConnection: (
    deptId: string | number,
    tokenOrData?: string | { telegram_bot_token?: string; chat_id?: string | number }
  ) => {
    let bodyPayload: any = undefined;
    if (typeof tokenOrData === 'string') {
      bodyPayload = { telegram_bot_token: tokenOrData };
    } else if (tokenOrData && typeof tokenOrData === 'object') {
      bodyPayload = tokenOrData;
    }
    return fetchApi<any>(`/admin/telegram/departments/${deptId}/test`, {
      method: 'POST',
      body: bodyPayload ? JSON.stringify(bodyPayload) : undefined,
    });
  },

  sendNow: (deptId: string | number, data: { telegram_bot_token: string; chat_id: string | number; department_name?: string; exam_category_id?: string | number }) =>
    fetchApi<any>(`/admin/telegram/departments/${deptId}/send-now`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  testBotToken: (token: string) => fetchApi<any>('/admin/telegram/test-bot', {
    method: 'POST',
    body: JSON.stringify({ token })
  }),

  getPosts: (params?: { status?: string; department_id?: string | number }) => {
    const query = params ? new URLSearchParams(params as any).toString() : '';
    return fetchApi<any>(`/admin/telegram/posts${query ? `?${query}` : ''}`);
  },

  createPost: (data: any) => fetchApi<any>('/admin/telegram/posts', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  updatePost: (postId: string | number, data: any) => fetchApi<any>(`/admin/telegram/posts/${postId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),

  deletePost: (postId: string | number) => fetchApi<any>(`/admin/telegram/posts/${postId}`, {
    method: 'DELETE',
  }),

  cancelPost: (postId: string | number) => fetchApi<any>(`/admin/telegram/posts/${postId}/cancel`, {
    method: 'POST',
  }),

  retryPost: (postId: string | number) => fetchApi<any>(`/admin/telegram/posts/${postId}/retry`, {
    method: 'POST',
  }),

  publishNowPost: (postId: string | number) => fetchApi<any>(`/admin/telegram/posts/${postId}/publish-now`, {
    method: 'POST',
  }),
  
  getNotificationHistory: (params?: { page?: number; per_page?: number }) => {
    const query = params ? new URLSearchParams(params as any).toString() : '';
    return fetchApi<any>(`/admin/telegram/notifications${query ? `?${query}` : ''}`);
  },

  retryNotification: (notificationId: string | number) => fetchApi<any>(`/admin/telegram/notifications/${notificationId}/retry`, {
    method: 'POST'
  }),
};
