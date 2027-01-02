import { fetchApi } from '@/lib/api';

export interface RecommendationRule {
  id: number;
  name: string;
  metric: string;
  operator: '<' | '<=' | '=' | '>=' | '>';
  threshold: number;
  minimum_questions: number;
  message_templates: Record<string, string>;
  action_type: 'short_note' | 'practice_set';
  priority: number;
  active: boolean;
}

const base = '/admin/insights/recommendation-rules';

export const recommendationRulesApi = {
  list: () => fetchApi<any>(base),
  create: (data: Partial<RecommendationRule>) => fetchApi<any>(base, {
    method: 'POST', body: JSON.stringify(data),
  }),
  update: (id: number, data: Partial<RecommendationRule>) => fetchApi<any>(`${base}/${id}`, {
    method: 'PUT', body: JSON.stringify(data),
  }),
  disable: (id: number) => fetchApi<any>(`${base}/${id}`, { method: 'DELETE' }),
  preview: (id: number) => fetchApi<any>(`${base}/${id}/preview`),
};
