// Template API Module
// Uses the global fetchApi function from ../api.ts

import { fetchApi, getToken } from "../api";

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
    const response = await fetchApi<ApiResponse<TemplateCategory[]>>("/template-categories");
    return response?.data || [];
  },

  // Get single category
  getById: async (id: number): Promise<TemplateCategory> => {
    const response = await fetchApi<ApiResponse<TemplateCategory>>(`/template-categories/${id}`);
    return response?.data;
  },

  // Create category (admin only)
  create: async (data: { name: string; description?: string }): Promise<TemplateCategory> => {
    const response = await fetchApi<ApiResponse<TemplateCategory>>("/template-categories", {
      method: "POST",
      body: JSON.stringify({ ...data, slug: data.name.toLowerCase().replace(/\s+/g, "-") }),
    });
    return response?.data;
  },

  // Update category (admin only)
  update: async (id: number, data: { name?: string; description?: string }): Promise<TemplateCategory> => {
    const response = await fetchApi<ApiResponse<TemplateCategory>>(`/template-categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    return response?.data;
  },

  // Delete category (admin only)
  delete: async (id: number): Promise<void> => {
    await fetchApi(`/template-categories/${id}`, { method: "DELETE" });
  },
};

// Template APIs
export const templateApi = {
  // Get all templates (public)
  getAll: async (): Promise<Template[]> => {
    const response = await fetchApi<ApiResponse<Template[]>>("/templates");
    return response?.data || [];
  },

  // Get single template (public)
  getById: async (id: number): Promise<Template> => {
    const response = await fetchApi<ApiResponse<Template>>(`/templates/${id}`);
    return response?.data;
  },

  // Get templates by category (public)
  getByCategory: async (categoryId: number): Promise<Template[]> => {
    const response = await fetchApi<ApiResponse<{ category: TemplateCategory; templates: Template[] }>>(
      `/templates/category/${categoryId}`
    );
    return response?.data?.templates || [];
  },

  // Create template (admin only)
  create: async (data: FormData): Promise<Template> => {
    const token = getToken();
    const response = await fetch(`/api/templates`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to create template");
    }
    
    const result = await response.json();
    return result?.data;
  },

  // Update template (admin only)
  update: async (id: number, data: FormData): Promise<Template> => {
    const token = getToken();
    const response = await fetch(`/api/templates/${id}?_method=PUT`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to update template");
    }
    
    const result = await response.json();
    return result?.data;
  },

  // Delete template (admin only)
  delete: async (id: number): Promise<void> => {
    await fetchApi(`/templates/${id}`, { method: "DELETE" });
  },

  // Request download (authenticated)
  requestDownload: async (id: number): Promise<{ file_url: string }> => {
    const response = await fetchApi<ApiResponse<{ template_id: number; title: string; file_url: string }>>(
      `/templates/${id}/download`,
      { method: "POST" }
    );
    return { file_url: response?.data?.file_url || "" };
  },

  // Download file (authenticated)
  downloadFile: async (id: number): Promise<Blob> => {
    const token = getToken();
    const response = await fetch(`/api/templates/${id}/download-file`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    
    if (!response.ok) {
      throw new Error("Failed to download file");
    }
    
    return response.blob();
  },

  // Get user's downloads (authenticated)
  getUserDownloads: async (): Promise<TemplateDownload[]> => {
    const response = await fetchApi<ApiResponse<TemplateDownload[]>>("/my-template-downloads");
    return response?.data || [];
  },
};
