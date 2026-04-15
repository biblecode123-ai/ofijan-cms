// Template API Module
// Uses the global fetchApi function from ../api.ts

// Template Category Types
export interface TemplateCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  templates_count?: number;
  created_at: string;
  updated_at: string;
}

// Template Types
export interface Template {
  id: number;
  title: string;
  description?: string;
  category_id: number;
  category?: TemplateCategory;
  file_path: string;
  preview_images: string[];
  is_premium: boolean;
  downloads_count: number;
  created_at: string;
  updated_at: string;
}

// Template Download Types
export interface TemplateDownload {
  id: number;
  user_id: number;
  template_id: number;
  template?: Template;
  downloaded_at: string;
  created_at: string;
}

// Analytics Types
export interface TemplateAnalytics {
  total_templates: number;
  total_downloads: number;
  premium_templates: number;
  free_templates: number;
  most_downloaded: Template[];
  downloads_by_category: {
    category_id: number;
    category_name: string;
    download_count: number;
  }[];
  daily_downloads: {
    date: string;
    count: number;
  }[];
  weekly_downloads: {
    week: string;
    count: number;
  }[];
  monthly_downloads: {
    month: string;
    count: number;
  }[];
}

// API Response wrapper
interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// Template Category APIs
export const templateCategoryApi = {
  // Get all categories
  getAll: async (): Promise<TemplateCategory[]> => {
    const response = await api.get<ApiResponse<TemplateCategory[]>>("/template-categories");
    return response.data.data || [];
  },

  // Get single category
  getById: async (id: number): Promise<TemplateCategory> => {
    const response = await api.get<ApiResponse<TemplateCategory>>(`/template-categories/${id}`);
    return response.data.data;
  },

  // Create category (admin only)
  create: async (data: { name: string; description?: string }): Promise<TemplateCategory> => {
    const response = await api.post<ApiResponse<TemplateCategory>>("/template-categories", {
      ...data,
      slug: data.name.toLowerCase().replace(/\s+/g, "-"),
    });
    return response.data.data;
  },

  // Update category (admin only)
  update: async (id: number, data: { name?: string; description?: string }): Promise<TemplateCategory> => {
    const response = await api.put<ApiResponse<TemplateCategory>>(`/template-categories/${id}`, data);
    return response.data.data;
  },

  // Delete category (admin only)
  delete: async (id: number): Promise<void> => {
    await api.delete(`/template-categories/${id}`);
  },
};

// Template APIs
export const templateApi = {
  // Get all templates (public)
  getAll: async (): Promise<Template[]> => {
    const response = await api.get<ApiResponse<Template[]>>("/templates");
    return response.data.data || [];
  },

  // Get single template (public)
  getById: async (id: number): Promise<Template> => {
    const response = await api.get<ApiResponse<Template>>(`/templates/${id}`);
    return response.data.data;
  },

  // Get templates by category (public)
  getByCategory: async (categoryId: number): Promise<Template[]> => {
    const response = await api.get<ApiResponse<{ category: TemplateCategory; templates: Template[] }>>(
      `/templates/category/${categoryId}`
    );
    return response.data.data?.templates || [];
  },

  // Create template (admin only)
  create: async (data: FormData): Promise<Template> => {
    const response = await api.post<ApiResponse<Template>>("/templates", data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data.data;
  },

  // Update template (admin only)
  update: async (id: number, data: FormData): Promise<Template> => {
    const response = await api.post<ApiResponse<Template>>(`/templates/${id}?_method=PUT`, data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data.data;
  },

  // Delete template (admin only)
  delete: async (id: number): Promise<void> => {
    await api.delete(`/templates/${id}`);
  },

  // Request download (authenticated)
  requestDownload: async (id: number): Promise<{ file_url: string }> => {
    const response = await api.post<ApiResponse<{ template_id: number; title: string; file_url: string }>>(
      `/templates/${id}/download`
    );
    return { file_url: response.data.data?.file_url || "" };
  },

  // Download file (authenticated)
  downloadFile: async (id: number): Promise<Blob> => {
    const response = await api.get(`/templates/${id}/download-file`, {
      responseType: "blob",
    });
    return response.data;
  },

  // Get user's downloads (authenticated)
  getUserDownloads: async (): Promise<TemplateDownload[]> => {
    const response = await api.get<ApiResponse<TemplateDownload[]>>("/my-template-downloads");
    return response.data.data || [];
  },
};

// Template Analytics APIs (admin only)
export const templateAnalyticsApi = {
  // Get overall analytics
  getAnalytics: async (): Promise<TemplateAnalytics> => {
    // This endpoint needs to be added to backend
    const response = await api.get<ApiResponse<TemplateAnalytics>>("/admin/template-analytics");
    return response.data.data;
  },

  // Get template downloads
  getDownloads: async (): Promise<TemplateDownload[]> => {
    // This endpoint needs to be added to backend
    const response = await api.get<ApiResponse<TemplateDownload[]>>("/admin/template-downloads");
    return response.data.data || [];
  },

  // Get stats for specific template
  getTemplateStats: async (templateId: number): Promise<{
    downloads: number;
    unique_users: number;
    daily_stats: { date: string; count: number }[];
  }> {
    const response = await api.get<ApiResponse<{
      downloads: number;
      unique_users: number;
      daily_stats: { date: string; count: number }[];
    }>>(`/admin/template-stats/${templateId}`);
    return response.data.data;
  },
};
