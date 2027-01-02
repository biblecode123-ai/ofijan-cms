import { fetchApi } from '@/lib/api';

export type DeliveryStatus = 'sent' | 'failed' | 'skipped' | 'pending' | null;

export interface WeeklyReportSummary {
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  pending: number;
  generation_queued?: number;
  generation_generating?: number;
  generation_failed?: number;
  pdf_pending?: number;
  pdf_failed?: number;
}

export interface WeeklyReportRow {
  id: number;
  student_id: number;
  student?: { id: number; name: string; email: string };
  generation_status?: string;
  pdf_status?: string;
  pdf_generated_at?: string | null;
  generation_error?: string | null;
  period_start: string;
  period_end: string;
  payload?: any;
  generated_at?: string;
  telegram_delivered_at?: string | null;
  delivery_channel?: string | null;
  delivery_status?: DeliveryStatus;
  delivery_error?: string | null;
}

export interface WeeklyReportsResponse {
  summary: WeeklyReportSummary;
  reports: {
    data: WeeklyReportRow[];
    current_page?: number;
    last_page?: number;
    total?: number;
  };
}

export const weeklyReportsApi = {
  list: (params?: { delivery_status?: string; page?: number }) => {
    const queryParams = new URLSearchParams();
    if (
      params?.delivery_status &&
      params.delivery_status !== 'undefined' &&
      params.delivery_status !== 'null' &&
      params.delivery_status !== ''
    ) {
      queryParams.set('delivery_status', params.delivery_status);
    }
    if (params?.page) {
      queryParams.set('page', String(params.page));
    }
    const query = queryParams.toString();
    return fetchApi<WeeklyReportsResponse>(`/admin/insights/weekly-reports${query ? `?${query}` : ''}`);
  },

  preview: (id: number) => fetchApi<any>(`/admin/insights/weekly-reports/${id}/preview`),

  regeneratePdf: (id: number) => fetchApi<any>(`/admin/insights/weekly-reports/${id}/regenerate-pdf`, { method: 'POST' }),

  switches: () => fetchApi<any>('/admin/insights/switches'),

  updateSwitch: (key: string, enabled: boolean) => fetchApi<any>(`/admin/insights/switches/${encodeURIComponent(key)}`, {
    method: 'PUT', body: JSON.stringify({ enabled }),
  }),

  deliver: (limit?: number) =>
    fetchApi<any>('/admin/insights/weekly-reports/deliver', {
      method: 'POST',
      body: JSON.stringify({ limit: limit ?? 200 }),
    }),
};
