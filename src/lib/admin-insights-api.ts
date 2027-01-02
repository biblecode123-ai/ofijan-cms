import { fetchApi } from '@/lib/api';

export interface FeatureSwitch {
  key: string;
  label: string;
  enabled: boolean;
  default: boolean;
}

export interface FeatureSwitches {
  environment: string;
  switches: FeatureSwitch[];
}

/** fetchApi returns either the whole answer or only its data. */
const readSwitches = (response: any): FeatureSwitches => response?.data ?? response;

export const adminInsightsApi = {
  dashboard: () => fetchApi<any>('/admin/insights/dashboard'),
  switches: () => fetchApi<any>('/admin/feature-switches').then(readSwitches),
  setSwitch: (key: string, enabled: boolean) =>
    fetchApi<any>(`/admin/feature-switches/${key}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }).then(readSwitches),
  examResults: () => fetchApi<any>('/admin/insights/exam-results'),
  attemptQuality: () => fetchApi<any>('/admin/insights/attempt-quality'),
};
