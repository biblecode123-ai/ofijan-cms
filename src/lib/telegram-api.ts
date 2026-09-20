import { getBackendUrl } from '@/lib/backend-url';

export const telegramApi = {
  getDepartments: () => fetch(`${getBackendUrl()}/api/v1/admin/telegram/departments`, {
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  updateSettings: (deptId: string, settings: any) => fetch(`${getBackendUrl()}/api/v1/admin/telegram/departments/${deptId}/settings`, {
    method: 'POST',
    headers: { 
      'Authorization': `Bearer ${localStorage.getItem('token')}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(settings)
  }).then(res => res.json()),

  testConnection: (deptId: string) => fetch(`${getBackendUrl()}/api/v1/admin/telegram/departments/${deptId}/test`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  getPosts: () => fetch(`${getBackendUrl()}/api/v1/admin/telegram/posts`, {
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),

  retryPost: (postId: string) => fetch(`${getBackendUrl()}/api/v1/admin/telegram/posts/${postId}/retry`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  }).then(res => res.json()),
};
