# Ofijan Backend CMS - Frontend Specification

## 1. Project Overview

### Project Name
**Ofijan CMS** - A comprehensive Content Management System for the Ofijan educational platform

### Project Type
Next.js 14+ Web Application (App Router)

### Core Functionality
A dual-role CMS frontend that supports both Admin and Data Encoder roles for managing educational content including questions, exams, quizzes, scholarships, blog posts, and more.

### Target Users
1. **Admin Users** - Full system access including user management, settings, analytics
2. **Data Encoder Users** - Content creation and management (questions, exams, quizzes, blog)

---

## 2. Technology Stack

### Core Framework
- **Next.js 14** - App Router architecture
- **TypeScript** - Type safety throughout
- **React 18** - UI components

### Styling
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Component library built on Radix UI

### State & Data Management
- **React Query** (@tanstack/react-query) - Server state management
- **Zustand** - Client state management
- **Axios** - HTTP client

### Form Handling
- **React Hook Form** - Form state management
- **Zod** - Schema validation

### Additional Libraries
- **Lucide React** - Icon library
- **date-fns** - Date formatting
- **React Hot Toast** - Toast notifications

---

## 3. UI/UX Specification

### Layout Structure

#### Main Layout
```
┌─────────────────────────────────────────────────────────────┐
│                        Top Header                            │
│  (Logo, Search, Notifications, User Menu)                  │
├──────────────┬──────────────────────────────────────────────┤
│              │                                               │
│   Sidebar    │              Main Content                   │
│   (240px)    │                                               │
│              │                                               │
│  - Dashboard │   ┌─────────────────────────────────────┐   │
│  - Content   │   │         Page Header                  │   │
│  - Users     │   ├─────────────────────────────────────┤   │
│  - Settings  │   │                                     │   │
│              │   │         Page Content                 │   │
│              │   │                                     │   │
│              │   └─────────────────────────────────────┘   │
│              │                                               │
└──────────────┴──────────────────────────────────────────────┘
```

#### Responsive Breakpoints
- **Mobile**: < 768px (Sidebar collapsed, hamburger menu)
- **Tablet**: 768px - 1024px (Sidebar collapsed by default)
- **Desktop**: > 1024px (Full sidebar visible)

### Visual Design

#### Color Palette
| Role | Color | Hex Code |
|------|-------|----------|
| Primary | Indigo | `#4F46E5` |
| Primary Hover | Dark Indigo | `#4338CA` |
| Secondary | Slate | `#64748B` |
| Accent | Emerald | `#10B981` |
| Danger | Red | `#EF4444` |
| Warning | Amber | `#F59E0B` |
| Background | White | `#FFFFFF` |
| Background Alt | Slate 50 | `#F8FAFC` |
| Border | Slate 200 | `#E2E8F0` |
| Text Primary | Slate 900 | `#0F172A` |
| Text Secondary | Slate 500 | `#64748B` |

#### Typography
| Element | Font | Size | Weight |
|---------|------|------|--------|
| H1 | Inter | 32px | 700 |
| H2 | Inter | 24px | 600 |
| H3 | Inter | 20px | 600 |
| Body | Inter | 14px | 400 |
| Small | Inter | 12px | 400 |
| Code | JetBrains Mono | 13px | 400 |

#### Spacing System
- Base unit: 4px
- Common spacings: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px

#### Visual Effects
- Border radius: 6px (small), 8px (medium), 12px (large)
- Shadows: `sm`, `md`, `lg`, `xl`
- Transitions: 150ms ease-in-out

### Components

#### Navigation
- **Sidebar**
  - Logo area (48px height)
  - Navigation items with icons
  - Active state: indigo background with white text
  - Hover state: slate-100 background
  - Collapsible sections for sub-items
  - Role-based visibility

- **Header**
  - Search bar (expandable on mobile)
  - Notification bell with badge
  - User avatar dropdown
  - Quick actions menu

#### Data Display
- **Data Table**
  - Sortable columns
  - Pagination (10, 25, 50, 100 per page)
  - Row selection (checkbox)
  - Bulk actions
  - Search/filter row
  - Responsive: horizontal scroll on mobile

- **Cards**
  - Stats cards with icon, value, label, trend
  - Content cards with image, title, description, actions

#### Forms
- **Input Fields**
  - Label above
  - Placeholder text
  - Error message below
  - Required indicator (*)
  - Help text (optional)

- **Select/Dropdown**
  - Searchable for long lists
  - Clear button
  - Multi-select support

- **Buttons**
  - Primary (indigo)
  - Secondary (outline)
  - Danger (red)
  - Ghost (transparent)
  - Sizes: sm, md, lg

#### Feedback
- **Toast Notifications**
  - Success (green)
  - Error (red)
  - Warning (amber)
  - Info (blue)
  - Position: top-right

- **Modal Dialogs**
  - Centered overlay
  - Close button
  - Action buttons in footer
  - Sizes: sm, md, lg, xl

---

## 4. Page Structure

### Authentication Pages

#### Login Page (`/login`)
- Logo
- Email input
- Password input
- Remember me checkbox
- Forgot password link
- Login button
- Google OAuth button (optional)

### Admin CMS Pages

#### Dashboard (`/admin/dashboard`)
- Stats cards: Total Users, Active Exams, Questions, Scholarships
- Recent activity feed
- Quick action buttons
- Charts: User growth, Exam submissions (optional)

#### User Management (`/admin/users`)
- User list table (name, email, role, status, created_at)
- Create user button
- Edit/Delete actions
- Role filter
- Search functionality

#### Content Management
- **Questions** (`/admin/questions`)
  - List view with filters (topic, type, status)
  - Create/Edit question form
  - Question preview
  - Approve/Reject actions
  
- **Exams** (`/admin/exams`)
  - Exam list with category, status
  - Create/Edit exam
  - Question assignment
  - Publish/Unpublish
  
- **Quizzes** (`/admin/quizzes`)
  - Daily quiz management
  - Quiz questions
  - Schedule/publish
  
- **Scholarships** (`/admin/scholarships`)
  - Scholarship types
  - Scholarship listings
  
- **Blog** (`/admin/blog`)
  - Posts list
  - Categories
  - Tags

#### System Settings
- **Payment Settings** (`/admin/settings/payments`)
- **Feature Settings** (`/admin/settings/features`)
- **Telegram Campaigns** (`/admin/telegram`)

#### Analytics & Reports
- **Leaderboard** (`/admin/leaderboard`)
- **Student Activity** (`/admin/activities`)
- **Exam Statistics** (`/admin/statistics`)

### Encoder CMS Pages

#### Dashboard (`/encoder/dashboard`)
- Stats: Questions created, Exams managed
- Recent content
- Quick actions

#### Content Management
- **Questions** (`/encoder/questions`)
  - Create/Edit/Delete questions
  - Question options management
  - Bulk operations
  
- **Exams** (`/encoder/exams`)
  - Create/Edit exams
  - Add questions to exams
  
- **Quizzes** (`/encoder/quizzes`)
  - Create/Edit daily quizzes
  - Add questions
  
- **Blog** (`/encoder/blog`)
  - Create/Edit blog posts
  - Manage categories & tags

---

## 5. Functionality Specification

### Authentication
1. **Login**
   - Email + Password authentication
   - JWT token storage in localStorage
   - Auto-redirect based on role

2. **Session Management**
   - Token refresh mechanism
   - Logout from all devices option

3. **Protected Routes**
   - Role-based route protection
   - Unauthorized access redirect

### CRUD Operations
1. **Create**
   - Form validation
   - Success/Error feedback
   - Redirect to list

2. **Read**
   - Paginated lists
   - Search & Filter
   - Detail view

3. **Update**
   - Pre-populated form
   - Optimistic updates

4. **Delete**
   - Confirmation dialog
   - Bulk delete support

### Data Handling
1. **API Integration**
   - Centralized API service
   - Request/Response interceptors
   - Error handling

2. **Caching**
   - React Query for server state
   - Stale-while-revalidate

3. **Optimistic Updates**
   - Immediate UI feedback
   - Rollback on error

---

## 6. API Integration

### Base Configuration
```
Base URL: Configured via environment variable
Headers: {
  Authorization: Bearer {token},
  Content-Type: application/json
}
```

### Service Layer Structure
```typescript
/services
  /auth
    - login()
    - logout()
    - profile()
  /users
    - getAll()
    - getById()
    - create()
    - update()
    - delete()
  /questions
    - getAll()
    - getById()
    - create()
    - update()
    - delete()
    - approve()
    - reject()
  /exams
    - getAll()
    - getById()
    - create()
    - update()
    - delete()
    - publish()
  /quizzes
    - getAll()
    - create()
    - update()
    - delete()
    - publish()
  // ... other services
```

---

## 7. Folder Structure

```
ofijan-cms/
├── public/
│   └── images/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   ├── (cms)/
│   │   │   ├── admin/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── users/
│   │   │   │   ├── questions/
│   │   │   │   ├── exams/
│   │   │   │   ├── quizzes/
│   │   │   │   ├── scholarships/
│   │   │   │   ├── blog/
│   │   │   │   ├── settings/
│   │   │   │   └── layout.tsx
│   │   │   ├── encoder/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── questions/
│   │   │   │   ├── exams/
│   │   │   │   ├── quizzes/
│   │   │   │   ├── blog/
│   │   │   │   └── layout.tsx
│   │   │   └── layout.tsx
│   │   ├── api/
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── select.tsx
│   │   │   ├── table.tsx
│   │   │   ├── card.tsx
│   │   │   ├── modal.tsx
│   │   │   └── ...
│   │   ├── layout/
│   │   │   ├── sidebar.tsx
│   │   │   ├── header.tsx
│   │   │   └── footer.tsx
│   │   ├── forms/
│   │   │   ├── question-form.tsx
│   │   │   ├── exam-form.tsx
│   │   │   └── ...
│   │   └── tables/
│   │       ├── questions-table.tsx
│   │       ├── exams-table.tsx
│   │       └── ...
│   ├── lib/
│   │   ├── api.ts
│   │   ├── utils.ts
│   │   └── constants.ts
│   ├── hooks/
│   │   ├── use-auth.ts
│   │   ├── use-questions.ts
│   │   └── ...
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── users.service.ts
│   │   ├── questions.service.ts
│   │   └── ...
│   ├── store/
│   │   ├── auth-store.ts
│   │   └── ui-store.ts
│   └── types/
│       ├── user.ts
│       ├── question.ts
│       ├── exam.ts
│       └── ...
├── .env.local
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 8. Role-Based Access Control

### Admin Permissions
| Feature | Access |
|---------|--------|
| User Management | Full CRUD |
| All Content | Full CRUD |
| System Settings | Full Access |
| Analytics | Full Access |
| Approve/Reject | Yes |

### Encoder Permissions
| Feature | Access |
|---------|--------|
| User Management | None |
| Questions | Create, Edit, Delete |
| Exams | Create, Edit, Delete |
| Quizzes | Create, Edit, Delete |
| Blog | Create, Edit, Delete |
| Settings | View Only |
| Analytics | Limited |

---

## 9. Acceptance Criteria

### Authentication
- [ ] User can log in with email/password
- [ ] Invalid credentials show error message
- [ ] Successful login redirects to role-based dashboard
- [ ] Logout clears session and redirects to login

### Admin CMS
- [ ] Dashboard displays stats and recent activity
- [ ] User management: create, edit, delete users
- [ ] Content management: full CRUD operations
- [ ] Settings pages are accessible and functional

### Encoder CMS
- [ ] Dashboard shows encoder-specific stats
- [ ] Can create/edit/delete questions
- [ ] Can create/edit/delete exams
- [ ] Can create/edit/delete quizzes
- [ ] Cannot access user management

### General
- [ ] Responsive design works on mobile/tablet/desktop
- [ ] Loading states shown during API calls
- [ ] Error messages displayed for failed operations
- [ ] Success notifications shown for successful operations

---

## 10. Environment Variables

```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:8000/api

# Optional: OAuth
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
```
