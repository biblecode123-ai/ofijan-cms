# PPT Template CMS Frontend Documentation

## Overview

This document describes the Frontend CMS Dashboard for managing PPT Templates in the Ofijan platform.

---

## 🎯 Features Implemented

### 1. Template Management
- **Browse Templates**: Grid/List view with search and filters
- **Create Template**: Upload PPT files with drag-drop support
- **Edit Template**: Modify template metadata and preview images
- **Delete Template**: Soft delete with confirmation dialog

### 2. Category Management
- **Browse Categories**: List view with search
- **Create Category**: Add new template categories
- **Edit Category**: Modify category name and description
- **Delete Category**: Remove unused categories

### 3. Analytics Dashboard
- **KPI Cards**: Total templates, premium, free, downloads
- **Charts**:
  - Bar chart: Downloads by category
  - Pie chart: Premium vs Free distribution
- **Top Templates**: Table of most downloaded templates

### 4. Upload Workflow
- **Step 1**: Drag & drop PPT file (.pptx, .ppt)
- **Step 2**: Upload up to 5 preview images
- **Step 3**: Fill metadata (title, description, category)
- **Step 4**: Toggle Premium/Free status
- **Step 5**: Submit to backend API

---

## 📁 File Structure

```
src/
├── app/(cms)/admin/templates/
│   ├── page.tsx                    # Templates management (list view)
│   ├── upload/
│   │   └── page.tsx                # Upload template with drag-drop
│   ├── categories/
│   │   └── page.tsx                # Category management
│   ├── stats/
│   │   └── page.tsx                # Analytics dashboard
│   └── [id]/
│       └── edit/
│           └── page.tsx            # Edit template
│
├── components/layout/
│   └── sidebar-config.ts          # Added template menu to sidebar
│
└── lib/
    ├── api.ts                     # Added template APIs
    └── api/
        └── templates.ts           # Re-exports from main api.ts
```

---

## 🧩 Components Used

### UI Components (shadcn/ui)
- `Card` - Container components
- `Button` - Actions and navigation
- `Input` - Form inputs
- `Textarea` - Description field
- `Label` - Form labels
- `Badge` - Status indicators
- `Dialog` - Modals (create, edit, delete)
- `Table` - Data display
- `Tabs` - View switching
- `Switch` - Premium toggle
- `DropdownMenu` - Action menus

### Icons (Lucide)
- `Upload` - File upload
- `FileText` - PPT files
- `Image` - Preview images
- `Crown` - Premium indicator
- `Download` - Download stats
- `Plus` - Add actions
- `Edit` - Edit actions
- `Trash2` - Delete actions
- `Grid3X3` - Grid view
- `List` - List view
- `BarChart3` - Analytics

---

## 📊 API Integration

### Added to `@/lib/api.ts`

```typescript
// Types
export interface TemplateCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  templates_count?: number;
}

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
}

// APIs
export const templateCategoryApi = {
  getAll: () => fetchApi<TemplateCategory[]>("/template-categories"),
  getById: (id: number) => fetchApi<TemplateCategory>(`/template-categories/${id}`),
  create: (data) => fetchApi<TemplateCategory>("/template-categories", { method: "POST", body: JSON.stringify(data) }),
  update: (id, data) => fetchApi<TemplateCategory>(`/template-categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id) => fetchApi<void>(`/template-categories/${id}`, { method: "DELETE" }),
};

export const templateApi = {
  getAll: () => fetchApi<Template[]>("/templates"),
  getById: (id: number) => fetchApi<Template>(`/templates/${id}`),
  getByCategory: (categoryId) => fetchApi<{ category, templates }>(`/templates/category/${categoryId}`),
  create: (data: FormData) => fetchApi<Template>("/templates", { method: "POST", body: data, headers: {} }),
  update: (id, data: FormData) => fetchApi<Template>(`/templates/${id}?_method=PUT`, { method: "POST", body: data, headers: {} }),
  delete: (id) => fetchApi<void>(`/templates/${id}`, { method: "DELETE" }),
  requestDownload: (id) => fetchApi<{ file_url }>(`/templates/${id}/download`, { method: "POST" }),
  getUserDownloads: () => fetchApi<TemplateDownload[]>("/my-template-downloads"),
};
```

---

## 🗺️ Routes Added to Sidebar

### Admin Sidebar
```typescript
{
  title: "Template Management",
  items: [
    {
      title: "PPT Templates",
      href: "/admin/templates",
      icon: Presentation,
      children: [
        { title: "Browse Templates", href: "/admin/templates", icon: List },
        { title: "Upload Template", href: "/admin/templates/upload", icon: PlusCircle },
        { title: "Categories", href: "/admin/templates/categories", icon: List },
        { title: "Download Stats", href: "/admin/templates/stats", icon: BarChart },
      ],
    },
  ],
}
```

### Encoder Sidebar
```typescript
{
  title: "Template Management",
  items: [
    {
      title: "PPT Templates",
      href: "/encoder/templates",
      icon: Presentation,
      children: [
        { title: "Browse Templates", href: "/encoder/templates", icon: List },
        { title: "Upload Template", href: "/encoder/templates/upload", icon: PlusCircle },
        { title: "Categories", href: "/encoder/templates/categories", icon: List },
      ],
    },
  ],
}
```

---

## 📱 Page Details

### 1. Templates List Page (`/admin/templates`)

**Features:**
- Stats cards (Total, Premium, Free, Downloads)
- Search by title/description
- Filter by category
- Filter by type (Premium/Free)
- Grid/List view toggle
- Pagination (12 items per page)
- Quick actions (View, Edit, Delete)

**UI Elements:**
- KPI cards with icons
- Filter dropdowns
- Search input
- Grid cards with preview images
- Table view for list mode
- Empty state

### 2. Upload Page (`/admin/templates/upload`)

**Features:**
- Drag & drop PPT file
- File validation (.pptx, .ppt)
- Drag & drop preview images (max 5)
- Image preview gallery
- Form validation
- Premium toggle
- Category selection

**Form Fields:**
- Title (required)
- Description (optional)
- Category (required dropdown)
- PPT File (required, drag-drop)
- Preview Images (optional, max 5)
- Premium Toggle

### 3. Edit Page (`/admin/templates/[id]/edit`)

**Features:**
- Load template data
- Display current PPT file (read-only)
- Add/remove preview images
- Edit metadata
- Premium toggle
- Category change

**UI Elements:**
- File info card
- Image gallery with remove buttons
- Form fields (same as upload)
- Save/Cancel buttons

### 4. Categories Page (`/admin/templates/categories`)

**Features:**
- List all categories
- Create new category
- Edit existing category
- Delete category
- Show template count per category

**Form Fields:**
- Name (required)
- Description (optional)

### 5. Stats Page (`/admin/templates/stats`)

**Features:**
- KPI cards
- Downloads by category (Bar chart)
- Premium vs Free distribution (Pie chart)
- Top 10 downloaded templates table

**Charts:**
- Recharts BarChart
- Recharts PieChart
- ResponsiveContainer for responsiveness

---

## 🔐 Access Control

- All template pages require authentication (handled by CMS layout)
- Admin and Encoder roles can access template management
- Premium check is handled by backend APIs

---

## 🎨 Design System

### Colors
- Primary: Blue (`#4f46e5`)
- Premium: Amber (`#f59e0b`)
- Free: Emerald (`#10b981`)
- Background: Slate 50 (`#f8fafc`)
- Cards: White

### Typography
- Headers: 3xl, 2xl bold
- Body: sm, base
- Labels: font-medium

### Spacing
- Page padding: 6 (1.5rem)
- Card padding: 4-6
- Gap between elements: 4-6

---

## 📈 State Management

- React `useState` for local state
- React `useEffect` for data loading
- React `useMemo` for computed values
- React `useCallback` for event handlers
- No external state management needed

---

## 🔄 Data Flow

1. **Load Data**: `useEffect` calls API on mount
2. **Display**: Data rendered in components
3. **User Action**: Form submission or button click
4. **API Call**: Async function calls backend
5. **Update**: Success → refresh data, show toast
6. **Error**: Show error toast

---

## 🚀 Performance Optimizations

- Pagination for template list
- `useMemo` for filtered/sorted data
- Image preview URLs cleaned up
- Lazy loading for charts (if needed)
- Form validation before API call

---

## 📝 Forms Validation

- Title: Required
- Category: Required
- PPT File: Required (upload page)
- Preview Images: Max 5

---

## 🎉 Features Summary

| Feature | Status |
|---------|--------|
| Template List with KPI cards | ✅ |
| Grid/List view toggle | ✅ |
| Search and filters | ✅ |
| Upload with drag-drop | ✅ |
| Edit template | ✅ |
| Delete with confirmation | ✅ |
| Category management | ✅ |
| Analytics with charts | ✅ |
| Premium toggle | ✅ |
| Image preview gallery | ✅ |
| Pagination | ✅ |
| Responsive design | ✅ |

---

## 🔗 Backend API Endpoints Consumed

```
GET    /api/template-categories      - List categories
POST   /api/template-categories      - Create category
PUT    /api/template-categories/{id} - Update category
DELETE /api/template-categories/{id} - Delete category

GET    /api/templates                - List templates
GET    /api/templates/{id}           - Get single template
POST   /api/templates                - Create template
POST   /api/templates/{id}?_method=PUT - Update template
DELETE /api/templates/{id}           - Delete template
GET    /api/templates/category/{id}  - Templates by category
```

---

*Document Version: 1.0*  
*Last Updated: April 15, 2026*  
*Author: Cascade AI Assistant*
