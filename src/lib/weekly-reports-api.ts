import { fetchApi } from '@/lib/api';

export type DeliveryStatus = 'sent' | 'failed' | 'skipped' | 'pending' | null;

export interface WeeklyReportSummary {
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  pending: number;
}

export interface WeeklyReportRow {
  id: number;
  student_id: number;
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
    const query = params ? new URLSearchParams(params as any).toString() : '';
    return fetchApi<WeeklyReportsResponse>(`/admin/insights/weekly-reports${query ? `?${query}` : ''}`);
  },

  deliver: (limit?: number) =>
    fetchApi<any>('/admin/insights/weekly-reports/deliver', {
      method: 'POST',
      body: JSON.stringify({ limit: limit ?? 200 }),
    }),
};
