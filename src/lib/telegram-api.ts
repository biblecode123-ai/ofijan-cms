import { getBackendBaseUrl } from '@/lib/backend-url';

export const telegramApi = {
  getDepartments: () => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/departments`, {
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  updateSettings: (deptId: string, settings: any) => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/departments/${deptId}/settings`, {
    method: 'POST',
    headers: { 
      'Authorization': `Bearer ${localStorage.getItem('token')}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(settings)
  }).then(res => res.json()),

  testConnection: (deptId: string) => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/departments/${deptId}/test`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  getPosts: () => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/posts`, {
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  retryPost: (postId: string) => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/posts/${postId}/retry`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),
  getNotificationHistory: (params: { page?: number; per_page?: number }) => {
    const query = new URLSearchParams(params as any).toString();
    return fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/notifications?${query}`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    }).then(res => res.json());
  },

  retryNotification: (notificationId: string) => fetch(`${getBackendBaseUrl()}/api/v1/admin/telegram/notifications/${notificationId}/retry`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),
};
