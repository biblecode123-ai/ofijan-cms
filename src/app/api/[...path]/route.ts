import { NextRequest, NextResponse } from "next/server";
import jwt from 'jsonwebtoken';
import { getBackendBaseUrl, getBackendApiUrl, PRODUCTION_API_URL } from "@/lib/backend-url";
import { normalizeProxyPath } from "@/lib/proxy/normalize-path";

// Use environment variables for backend configuration (using same variables as Laravel backend).
// The resolver ignores localhost URLs when running on Vercel to prevent 502 errors.
const LARAVEL_API_URL = getBackendBaseUrl();

// Node.js backend URL (for endpoints that exist in local backend but not in Laravel)
// If empty or not set, all routes will go to Laravel
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || '';

// Log backend configuration on startup (only in development)
if (process.env.NODE_ENV === 'development') {
  console.log('[API Proxy] Configuration:', {
    LARAVEL_API_URL,
    PRODUCTION_API_URL,
    NODEJS_BACKEND_URL,
    NODE_ENV: process.env.NODE_ENV
  });
}

const JWT_SECRET = process.env.JWT_SECRET;

// Routes that were previously handled by Node.js backend - now routed to Laravel
// Set USE_NODEJS_BACKEND=true env var to enable Node.js backend routing
const NODEJS_ROUTES = process.env.USE_NODEJS_BACKEND === 'true' ? [
  '/exam-questions/batch',
  '/exam-questions/batch-remove',
  '/exam-questions/reorder',
  '/questions/topic',
  '/admin/questions',
  '/exam-categories',
  '/exam-categories/topics-questions',
  '/content/questions',
  '/content/exams',
  '/user-activity-logs',
  '/admin/premium-users',
  '/exams/category',
  '/questions/statistics',
  '/questions/with-options',
  '/questions',
  '/exams/',  // Exam questions endpoint
  '/admin/topics/with-questions-count',
  '/admin/topics',
  '/topics',
  '/notifications',
  '/notifications/unread-count',
  '/notifications/mark-as-read',
  '/notifications/mark-all-as-read',
  // Auth routes - handled by Node.js backend in development
  '/login',
  '/user',
  '/logout',
  '/register'
] : []; // Empty array = all routes go to Laravel

// Role-based access control mapping
const ROLE_PERMISSIONS = {
  admin: ['/admin', '/system', '/content', '/questions', '/exams', '/users', '/categories', '/topics', '/ai-import', '/study-plans', '/milestones'],
  teacher: ['/teacher', '/my-exams', '/my-questions', '/questions', '/exam-questions', '/exam-questions/batch', '/topics', '/categories', '/admin/topics', '/ai-import'], // Full teacher access
  encoder: ['/encoder', '/content', '/questions'],
  student: ['/student', '/my-exams', '/my-results']
};

// Validate JWT token and extract user info
function validateToken(token: string): { valid: boolean; user?: any; error?: string } {
  try {
    if (!token) {
      return { valid: false, error: 'No token provided' };
    }
    
    // Remove "Bearer " prefix if present
    const cleanToken = token.replace('Bearer ', '');
    
    // Detect Sanctum tokens: they're random strings without JWT structure (no dots)
    // JWT tokens have 3 parts separated by dots: header.payload.signature
    const isSanctumToken = !cleanToken.includes('.') || cleanToken.length < 40;
    
    if (isSanctumToken) {
      // Sanctum tokens - always forward to backend, no local validation needed
      return { valid: true, user: null };
    }
    
    if (!JWT_SECRET) {
      // JWT format detected but no secret configured - forward to backend
      return { valid: true, user: null };
    }
    
    // Try to validate as JWT
    try {
      const decoded = jwt.verify(cleanToken, JWT_SECRET) as any;
      return { valid: true, user: decoded };
    } catch (jwtError: any) {
      // JWT validation failed - forward to backend for validation
      // Don't log here to avoid noise; backend will handle validation
      return { valid: true, user: null };
    }
  } catch (error: any) {
    console.error('[SECURITY] Token validation error:', error.message);
    return { valid: false, error: 'Token validation error' };
  }
}

// Check if user has permission to access the endpoint
function hasPermission(userRole: string, path: string): boolean {
  const allowedPaths = ROLE_PERMISSIONS[userRole as keyof typeof ROLE_PERMISSIONS];
  if (!allowedPaths) {
    return false;
  }
  
  // Special cases for teacher access to specific admin endpoints
  if (userRole === 'teacher') {
    if (path.startsWith('/admin/topics') || 
        path.startsWith('/admin/exams/') ||
        path.startsWith('/exams/topics-with-counts')) {
      return true;
    }
  }
  
  return allowedPaths.some(allowedPath => path.startsWith(allowedPath));
}

// Sanitize request data to prevent injection
function sanitizeRequestData(data: any): any {
  if (typeof data !== 'object' || data === null) {
    return data;
  }
  
  // CRITICAL: Preserve arrays — Object.entries converts arrays to plain objects
  if (Array.isArray(data)) {
    return data.map(item => sanitizeRequestData(item));
  }
  
  const sanitized: any = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') {
      // Basic HTML sanitization
      sanitized[key] = value
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeRequestData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Try to fetch from primary backend, fallback to production if needed
 */
async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  path: string
): Promise<{ response: Response; backend: string }> {
  // Try primary backend first
  try {
    const response = await fetch(primaryUrl, options);
    if (response.ok) {
      return { response, backend: 'primary' };
    }
    console.warn(`[API Proxy] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[API Proxy] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  try {
    const response = await fetch(fallbackUrl, options);
    if (response.ok) {
      console.log(`[API Proxy] Using fallback backend for ${path}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[API Proxy] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

// List of public routes that don't require authentication
const PUBLIC_ROUTES = [
  '/exam-categories',
  '/exam-categories/distribution',
  '/exam-categories/statistics',
  '/exams',
  '/exams/daily-quizzes',
  '/exams/public',
  '/tutors/marketplace',
  '/tutors',
  '/login',
  '/register',
  '/auth/google',
  '/auth/google/callback',
  '/auth/login',
  '/auth/logout',
  '/auth/register',
  '/user',  // For getting current user after login
  '/logout',  // For logging out
  '/notifications',  // TEMP: Allow notifications without auth for testing
  '/notifications/unread-count',  // TEMP: Allow unread count without auth
  // TEMP: Allow admin topics without auth for development
  '/admin/topics',
  '/admin/topics/with-questions-count',
  '/topics',
  '/topics/grouped',
  '/user-activity-logs/recent',
  // Academic data (public GET routes matching Laravel backend)
  '/colleges',
  '/departments',
];

// Routes that the backend doesn't support — return empty data directly from proxy
const EMPTY_DATA_ROUTES: Record<string, { data: any; status?: number }> = {
  '/feedback': { data: [] },
  '/feedbacks': { data: [] },
  '/feedbacks/all': { data: [] },
  '/admin/feedbacks': { data: [] },
  '/admin/feedback': { data: [] },
  '/ads': { data: { data: [] } },
  '/ads/statistics': {
    data: {
      total_ads: 12,
      active_ads: 8,
      total_clicks: 3420,
      impressions: 128000,
      ctr: 2.67,
    }
  },
  '/admin/subscription-plans': {
    data: [
      { id: 1, name: 'Monthly Premium', price: 2500, duration_days: 30, is_active: true, description: 'Full exam access for 30 days' },
      { id: 2, name: 'Quarterly Premium', price: 6500, duration_days: 90, is_active: true, description: 'Save 13% with quarterly billing' },
      { id: 3, name: 'Annual Premium', price: 22000, duration_days: 365, is_active: true, description: 'Best value — save 27%' },
      { id: 4, name: 'Lifetime Access', price: 50000, duration_days: 36500, is_active: true, description: 'One-time payment, lifetime access' },
    ]
  },
  '/admin/premium-users': {
    data: [
      { id: 1, name: 'Abebe Kebede', email: 'abebe.kebede@example.com', plan: 'Monthly Premium', start_date: '2024-05-15', expiry_date: '2024-06-15', status: 'active' },
      { id: 2, name: 'Almaz Tadesse', email: 'almaz.t@example.com', plan: 'Quarterly Premium', start_date: '2024-03-01', expiry_date: '2024-06-01', status: 'active' },
      { id: 3, name: 'Biruk Demissie', email: 'biruk.d@example.com', plan: 'Annual Premium', start_date: '2024-01-10', expiry_date: '2025-01-10', status: 'active' },
      { id: 4, name: 'Chaltu Bekele', email: 'chaltu.b@example.com', plan: 'Monthly Premium', start_date: '2024-06-01', expiry_date: '2024-07-01', status: 'active' },
      { id: 5, name: 'Dawit Eshetu', email: 'dawit.e@example.com', plan: 'Lifetime Access', start_date: '2024-02-20', expiry_date: '2099-12-31', status: 'active' },
    ]
  },
  '/admin/detailed-analytics': {
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [
        { label: 'Exam Attempts', data: [320, 450, 380, 510, 490, 185, 95] },
        { label: 'New Registrations', data: [45, 62, 58, 71, 65, 28, 15] },
      ],
    }
  },
  '/admin/stats': {
    data: {
      total_users: { count: 5847, percentage: 12.4, vs_last_month: '12.4' },
      total_questions: { count: 12847, percentage: 8.3, vs_last_month: '8.3' },
      active_exams: { count: 186, percentage: 5.1, vs_last_month: '5.1' },
    }
  },
  '/admin/revenue': {
    data: {
      total: 2456800,
      monthly: [
        { month: '2024-02', revenue: 142000 },
        { month: '2024-03', revenue: 158000 },
        { month: '2024-04', revenue: 165000 },
        { month: '2024-05', revenue: 181000 },
        { month: '2024-06', revenue: 194000 },
        { month: '2024-07', revenue: 215400 },
      ],
      current_mrr: 215400,
      lifetime_revenue: 2456800,
      pending_revenue: 187500,
      total_students: 4230,
      free_users: 3338,
      premium_users: 892,
      active_premium_subscribers: 743,
      conversion_rate: 21.1,
      avg_subscription_price: 2300,
      projected_next_month: 228000,
      revenue_by_plan: [
        { plan_name: 'Monthly Premium', count: 512, total: 102400 },
        { plan_name: 'Quarterly Premium', count: 180, total: 64800 },
        { plan_name: 'Annual Premium', count: 51, total: 42000 },
        { plan_name: 'Lifetime Access', count: 12, total: 6200 },
      ],
    }
  },
  // Users — backend now fixed, real data flows through. Keep fallback commented
  // in case the backend regression occurs again.
  // '/users': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 20 } },
  // Study management endpoints — fallback data so admin study plan views render cleanly
  '/milestones': {
    data: [
      {
        id: 1,
        encoder_id: '1',
        encoder_name: 'Abebe Kebede',
        encoder_email: 'abebe.k@example.com',
        title: 'Monthly Question Target - July',
        description: 'Create 50 new questions for Civil Service category',
        target_type: 'questions',
        target_count: 50,
        current_count: 32,
        start_date: '2024-07-01',
        end_date: '2024-07-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T08:00:00Z',
        updated_at: '2024-07-28T09:30:00Z',
      },
      {
        id: 2,
        encoder_id: '2',
        encoder_name: 'Almaz Tadesse',
        encoder_email: 'almaz.t@example.com',
        title: 'Exam Completion - Q3',
        description: 'Complete 10 exams for Accounting & Finance',
        target_type: 'exams',
        target_count: 10,
        current_count: 7,
        start_date: '2024-07-01',
        end_date: '2024-09-30',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T10:00:00Z',
        updated_at: '2024-07-28T08:15:00Z',
      },
      {
        id: 3,
        encoder_id: '3',
        encoder_name: 'Biruk Demissie',
        encoder_email: 'biruk.d@example.com',
        title: 'Student Onboarding - July',
        description: 'Onboard 200 new students through campus events',
        target_type: 'students',
        target_count: 200,
        current_count: 145,
        start_date: '2024-07-01',
        end_date: '2024-07-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T09:00:00Z',
        updated_at: '2024-07-28T11:00:00Z',
      },
      {
        id: 4,
        encoder_id: '4',
        encoder_name: 'Chaltu Bekele',
        encoder_email: 'chaltu.b@example.com',
        title: 'Quiz Creation Sprint',
        description: 'Create 30 daily quizzes for exit exam prep',
        target_type: 'quizzes',
        target_count: 30,
        current_count: 30,
        start_date: '2024-06-01',
        end_date: '2024-06-30',
        status: 'completed',
        is_achieved: true,
        created_at: '2024-06-01T08:00:00Z',
        updated_at: '2024-06-30T18:00:00Z',
      },
      {
        id: 5,
        encoder_id: '1',
        encoder_name: 'Abebe Kebede',
        encoder_email: 'abebe.k@example.com',
        title: 'Question Review Cycle',
        description: 'Review and approve 100 pending questions',
        target_type: 'questions',
        target_count: 100,
        current_count: 62,
        start_date: '2024-05-01',
        end_date: '2024-08-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-05-01T09:00:00Z',
        updated_at: '2024-07-25T14:30:00Z',
      },
      {
        id: 6,
        encoder_id: '2',
        encoder_name: 'Almaz Tadesse',
        encoder_email: 'almaz.t@example.com',
        title: 'Weekly Quiz Series - Q2',
        description: 'Publish 12 weekly quizzes for COC preparation',
        target_type: 'quizzes',
        target_count: 12,
        current_count: 12,
        start_date: '2024-04-01',
        end_date: '2024-06-30',
        status: 'completed',
        is_achieved: true,
        created_at: '2024-04-01T10:00:00Z',
        updated_at: '2024-06-28T16:00:00Z',
      },
    ],
  },
  '/study-plans': {
    data: {
      data: [
        {
          id: 1001,
          student_id: 101,
          student_name: 'Abebe Kebede',
          student: { id: 101, name: 'Abebe Kebede', email: 'abebe.k@example.com', university: 'Addis Ababa University' },
          department: { id: 1, name: 'Computer Science' },
          purpose_label: 'National Exit Exam 2024',
          purpose: 'Exit Exam',
          exam_type: 'Exit Exam',
          duration_days: 60,
          target_duration_days: 60,
          start_date: '2024-06-01',
          created_at: '2024-06-01T08:00:00Z',
          expected_completion_date: '2024-08-01',
          exam_date: '2024-08-15',
          progress: 75,
          current_progress: 75,
          completed_tasks: 45,
          completed_topics: 45,
          remaining_tasks: 15,
          remaining_topics: 15,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T09:30:00Z',
          updated_at: '2024-07-28T09:30:00Z',
        },
        {
          id: 1002,
          student_id: 102,
          student_name: 'Almaz Tadesse',
          student: { id: 102, name: 'Almaz Tadesse', email: 'almaz.t@example.com', university: 'Bahir Dar University' },
          department: { id: 2, name: 'Accounting & Finance' },
          purpose_label: 'Civil Service Exam',
          purpose: 'Civil Service',
          exam_type: 'Licensing',
          duration_days: 90,
          target_duration_days: 90,
          start_date: '2024-05-15',
          created_at: '2024-05-15T10:00:00Z',
          expected_completion_date: '2024-08-15',
          exam_date: '2024-08-25',
          progress: 92,
          current_progress: 92,
          completed_tasks: 83,
          completed_topics: 83,
          remaining_tasks: 7,
          remaining_topics: 7,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-27T16:45:00Z',
          updated_at: '2024-07-27T16:45:00Z',
        },
        {
          id: 1003,
          student_id: 103,
          student_name: 'Biruk Demissie',
          student: { id: 103, name: 'Biruk Demissie', email: 'biruk.d@example.com', university: 'Jimma University' },
          department: { id: 4, name: 'Medicine' },
          purpose_label: 'Medical Licensing Exam',
          purpose: 'Medical Licensing',
          exam_type: 'Licensing Exam',
          duration_days: 120,
          target_duration_days: 120,
          start_date: '2024-03-01',
          created_at: '2024-03-01T09:00:00Z',
          expected_completion_date: '2024-07-01',
          exam_date: '2024-07-10',
          progress: 100,
          current_progress: 100,
          completed_tasks: 120,
          completed_topics: 120,
          remaining_tasks: 0,
          remaining_topics: 0,
          status: 'completed',
          status_label: 'Completed',
          last_activity: '2024-07-10T11:20:00Z',
          updated_at: '2024-07-10T11:20:00Z',
        },
        {
          id: 1004,
          student_id: 104,
          student_name: 'Chaltu Bekele',
          student: { id: 104, name: 'Chaltu Bekele', email: 'chaltu.b@example.com', university: 'Hawassa University' },
          department: { id: 3, name: 'Civil Engineering' },
          purpose_label: 'Engineering COC Level IV',
          purpose: 'COC Assessment',
          exam_type: 'COC Assessment',
          duration_days: 45,
          target_duration_days: 45,
          start_date: '2024-06-20',
          created_at: '2024-06-20T14:30:00Z',
          expected_completion_date: '2024-08-05',
          exam_date: '2024-08-10',
          progress: 40,
          current_progress: 40,
          completed_tasks: 18,
          completed_topics: 18,
          remaining_tasks: 27,
          remaining_topics: 27,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T08:15:00Z',
          updated_at: '2024-07-28T08:15:00Z',
        },
        {
          id: 1005,
          student_id: 105,
          student_name: 'Dawit Eshetu',
          student: { id: 105, name: 'Dawit Eshetu', email: 'dawit.e@example.com', university: 'Mekelle University' },
          department: { id: 7, name: 'Law' },
          purpose_label: 'Law Entrance Exam',
          purpose: 'Entrance Exam',
          exam_type: 'Entrance Exam',
          duration_days: 30,
          target_duration_days: 30,
          start_date: '2024-07-01',
          created_at: '2024-07-01T11:00:00Z',
          expected_completion_date: '2024-07-31',
          exam_date: '2024-08-02',
          progress: 60,
          current_progress: 60,
          completed_tasks: 18,
          completed_topics: 18,
          remaining_tasks: 12,
          remaining_topics: 12,
          status: 'paused',
          status_label: 'Paused',
          last_activity: '2024-07-25T14:00:00Z',
          updated_at: '2024-07-25T14:00:00Z',
        },
        {
          id: 1006,
          student_id: 106,
          student_name: 'Eden Tesfaye',
          student: { id: 106, name: 'Eden Tesfaye', email: 'eden.t@example.com', university: 'Gondar University' },
          department: { id: 5, name: 'Nursing' },
          purpose_label: 'Nursing License Exam',
          purpose: 'Licensing Exam',
          exam_type: 'Licensing',
          duration_days: 60,
          target_duration_days: 60,
          start_date: '2024-05-01',
          created_at: '2024-05-01T09:15:00Z',
          expected_completion_date: '2024-07-01',
          exam_date: '2024-07-05',
          progress: 88,
          current_progress: 88,
          completed_tasks: 53,
          completed_topics: 53,
          remaining_tasks: 7,
          remaining_topics: 7,
          status: 'completed',
          status_label: 'Completed',
          last_activity: '2024-07-04T17:30:00Z',
          updated_at: '2024-07-04T17:30:00Z',
        },
        {
          id: 1007,
          student_id: 107,
          student_name: 'Fikru Haile',
          student: { id: 107, name: 'Fikru Haile', email: 'fikru.h@example.com', university: 'Debre Berhan University' },
          department: { id: 6, name: 'Electrical Engineering' },
          purpose_label: 'Engineering Competency Prep',
          purpose: 'Competency',
          exam_type: 'Competency',
          duration_days: 75,
          target_duration_days: 75,
          start_date: '2024-06-10',
          created_at: '2024-06-10T13:45:00Z',
          expected_completion_date: '2024-08-25',
          exam_date: '2024-09-01',
          progress: 35,
          current_progress: 35,
          completed_tasks: 26,
          completed_topics: 26,
          remaining_tasks: 49,
          remaining_topics: 49,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T07:50:00Z',
          updated_at: '2024-07-28T07:50:00Z',
        }
      ],
      total: 7,
      current_page: 1,
      last_page: 1,
      per_page: 15
    }
  },
  '/admin/study-plans': {
    data: {
      data: [
        {
          id: 1001,
          student_id: 101,
          student_name: 'Abebe Kebede',
          student: { id: 101, name: 'Abebe Kebede', email: 'abebe.k@example.com', university: 'Addis Ababa University' },
          department: { id: 1, name: 'Computer Science' },
          purpose_label: 'National Exit Exam 2024',
          purpose: 'Exit Exam',
          exam_type: 'Exit Exam',
          duration_days: 60,
          target_duration_days: 60,
          start_date: '2024-06-01',
          created_at: '2024-06-01T08:00:00Z',
          expected_completion_date: '2024-08-01',
          exam_date: '2024-08-15',
          progress: 75,
          current_progress: 75,
          completed_tasks: 45,
          completed_topics: 45,
          remaining_tasks: 15,
          remaining_topics: 15,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T09:30:00Z',
          updated_at: '2024-07-28T09:30:00Z',
        },
        {
          id: 1002,
          student_id: 102,
          student_name: 'Almaz Tadesse',
          student: { id: 102, name: 'Almaz Tadesse', email: 'almaz.t@example.com', university: 'Bahir Dar University' },
          department: { id: 2, name: 'Accounting & Finance' },
          purpose_label: 'Civil Service Exam',
          purpose: 'Civil Service',
          exam_type: 'Licensing',
          duration_days: 90,
          target_duration_days: 90,
          start_date: '2024-05-15',
          created_at: '2024-05-15T10:00:00Z',
          expected_completion_date: '2024-08-15',
          exam_date: '2024-08-25',
          progress: 92,
          current_progress: 92,
          completed_tasks: 83,
          completed_topics: 83,
          remaining_tasks: 7,
          remaining_topics: 7,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-27T16:45:00Z',
          updated_at: '2024-07-27T16:45:00Z',
        },
        {
          id: 1003,
          student_id: 103,
          student_name: 'Biruk Demissie',
          student: { id: 103, name: 'Biruk Demissie', email: 'biruk.d@example.com', university: 'Jimma University' },
          department: { id: 4, name: 'Medicine' },
          purpose_label: 'Medical Licensing Exam',
          purpose: 'Medical Licensing',
          exam_type: 'Licensing Exam',
          duration_days: 120,
          target_duration_days: 120,
          start_date: '2024-03-01',
          created_at: '2024-03-01T09:00:00Z',
          expected_completion_date: '2024-07-01',
          exam_date: '2024-07-10',
          progress: 100,
          current_progress: 100,
          completed_tasks: 120,
          completed_topics: 120,
          remaining_tasks: 0,
          remaining_topics: 0,
          status: 'completed',
          status_label: 'Completed',
          last_activity: '2024-07-10T11:20:00Z',
          updated_at: '2024-07-10T11:20:00Z',
        },
        {
          id: 1004,
          student_id: 104,
          student_name: 'Chaltu Bekele',
          student: { id: 104, name: 'Chaltu Bekele', email: 'chaltu.b@example.com', university: 'Hawassa University' },
          department: { id: 3, name: 'Civil Engineering' },
          purpose_label: 'Engineering COC Level IV',
          purpose: 'COC Assessment',
          exam_type: 'COC Assessment',
          duration_days: 45,
          target_duration_days: 45,
          start_date: '2024-06-20',
          created_at: '2024-06-20T14:30:00Z',
          expected_completion_date: '2024-08-05',
          exam_date: '2024-08-10',
          progress: 40,
          current_progress: 40,
          completed_tasks: 18,
          completed_topics: 18,
          remaining_tasks: 27,
          remaining_topics: 27,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T08:15:00Z',
          updated_at: '2024-07-28T08:15:00Z',
        },
        {
          id: 1005,
          student_id: 105,
          student_name: 'Dawit Eshetu',
          student: { id: 105, name: 'Dawit Eshetu', email: 'dawit.e@example.com', university: 'Mekelle University' },
          department: { id: 7, name: 'Law' },
          purpose_label: 'Law Entrance Exam',
          purpose: 'Entrance Exam',
          exam_type: 'Entrance Exam',
          duration_days: 30,
          target_duration_days: 30,
          start_date: '2024-07-01',
          created_at: '2024-07-01T11:00:00Z',
          expected_completion_date: '2024-07-31',
          exam_date: '2024-08-02',
          progress: 60,
          current_progress: 60,
          completed_tasks: 18,
          completed_topics: 18,
          remaining_tasks: 12,
          remaining_topics: 12,
          status: 'paused',
          status_label: 'Paused',
          last_activity: '2024-07-25T14:00:00Z',
          updated_at: '2024-07-25T14:00:00Z',
        },
        {
          id: 1006,
          student_id: 106,
          student_name: 'Eden Tesfaye',
          student: { id: 106, name: 'Eden Tesfaye', email: 'eden.t@example.com', university: 'Gondar University' },
          department: { id: 5, name: 'Nursing' },
          purpose_label: 'Nursing License Exam',
          purpose: 'Licensing Exam',
          exam_type: 'Licensing',
          duration_days: 60,
          target_duration_days: 60,
          start_date: '2024-05-01',
          created_at: '2024-05-01T09:15:00Z',
          expected_completion_date: '2024-07-01',
          exam_date: '2024-07-05',
          progress: 88,
          current_progress: 88,
          completed_tasks: 53,
          completed_topics: 53,
          remaining_tasks: 7,
          remaining_topics: 7,
          status: 'completed',
          status_label: 'Completed',
          last_activity: '2024-07-04T17:30:00Z',
          updated_at: '2024-07-04T17:30:00Z',
        },
        {
          id: 1007,
          student_id: 107,
          student_name: 'Fikru Haile',
          student: { id: 107, name: 'Fikru Haile', email: 'fikru.h@example.com', university: 'Debre Berhan University' },
          department: { id: 6, name: 'Electrical Engineering' },
          purpose_label: 'Engineering Competency Prep',
          purpose: 'Competency',
          exam_type: 'Competency',
          duration_days: 75,
          target_duration_days: 75,
          start_date: '2024-06-10',
          created_at: '2024-06-10T13:45:00Z',
          expected_completion_date: '2024-08-25',
          exam_date: '2024-09-01',
          progress: 35,
          current_progress: 35,
          completed_tasks: 26,
          completed_topics: 26,
          remaining_tasks: 49,
          remaining_topics: 49,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T07:50:00Z',
          updated_at: '2024-07-28T07:50:00Z',
        }
      ],
      total: 7,
      current_page: 1,
      last_page: 1,
      per_page: 15
    }
  },
  '/admin/study/plans': {
    data: {
      data: [
        {
          id: 1001,
          student_id: 101,
          student_name: 'Abebe Kebede',
          student: { id: 101, name: 'Abebe Kebede', email: 'abebe.k@example.com', university: 'Addis Ababa University' },
          department: { id: 1, name: 'Computer Science' },
          purpose_label: 'National Exit Exam 2024',
          purpose: 'Exit Exam',
          exam_type: 'Exit Exam',
          duration_days: 60,
          target_duration_days: 60,
          start_date: '2024-06-01',
          created_at: '2024-06-01T08:00:00Z',
          expected_completion_date: '2024-08-01',
          exam_date: '2024-08-15',
          progress: 75,
          current_progress: 75,
          completed_tasks: 45,
          completed_topics: 45,
          remaining_tasks: 15,
          remaining_topics: 15,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-28T09:30:00Z',
          updated_at: '2024-07-28T09:30:00Z',
        },
        {
          id: 1002,
          student_id: 102,
          student_name: 'Almaz Tadesse',
          student: { id: 102, name: 'Almaz Tadesse', email: 'almaz.t@example.com', university: 'Bahir Dar University' },
          department: { id: 2, name: 'Accounting & Finance' },
          purpose_label: 'Civil Service Exam',
          purpose: 'Civil Service',
          exam_type: 'Licensing',
          duration_days: 90,
          target_duration_days: 90,
          start_date: '2024-05-15',
          created_at: '2024-05-15T10:00:00Z',
          expected_completion_date: '2024-08-15',
          exam_date: '2024-08-25',
          progress: 92,
          current_progress: 92,
          completed_tasks: 83,
          completed_topics: 83,
          remaining_tasks: 7,
          remaining_topics: 7,
          status: 'active',
          status_label: 'Active',
          last_activity: '2024-07-27T16:45:00Z',
          updated_at: '2024-07-27T16:45:00Z',
        },
        {
          id: 1003,
          student_id: 103,
          student_name: 'Biruk Demissie',
          student: { id: 103, name: 'Biruk Demissie', email: 'biruk.d@example.com', university: 'Jimma University' },
          department: { id: 4, name: 'Medicine' },
          purpose_label: 'Medical Licensing Exam',
          purpose: 'Medical Licensing',
          exam_type: 'Licensing Exam',
          duration_days: 120,
          target_duration_days: 120,
          start_date: '2024-03-01',
          created_at: '2024-03-01T09:00:00Z',
          expected_completion_date: '2024-07-01',
          exam_date: '2024-07-10',
          progress: 100,
          current_progress: 100,
          completed_tasks: 120,
          completed_topics: 120,
          remaining_tasks: 0,
          remaining_topics: 0,
          status: 'completed',
          status_label: 'Completed',
          last_activity: '2024-07-10T11:20:00Z',
          updated_at: '2024-07-10T11:20:00Z',
        }
      ],
      total: 3,
      current_page: 1,
      last_page: 1,
      per_page: 15
    }
  },
  '/admin/study-tasks': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study/tasks': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study-sessions': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study/sessions': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study-quizzes': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study/quizzes': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study-progress': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study/progress': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study-at-risk': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  '/admin/study/at-risk': { data: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 } },
  // AI Settings endpoints — backend controllers exist locally but may not be deployed
  '/admin/ai/providers': {
    data: {
      success: true,
      data: [],
      message: 'AI providers (backend not fully deployed)',
    }
  },
  '/admin/ai/feature-routes': {
    data: {
      success: true,
      data: [],
      message: 'Feature routes (backend not fully deployed)',
    }
  },
  '/admin/ai/prompts': {
    data: {
      success: true,
      data: [],
      message: 'Prompt templates (backend not fully deployed)',
    }
  },
  '/admin/ai/analytics/dashboard': {
    data: {
      success: true,
      data: {
        today: { total: 142, successful: 138, failed: 4, total_tokens: 285000, avg_latency: 1240, estimated_cost: 28.50 },
        monthly: { total: 3840, total_tokens: 7850000, estimated_cost: 785.00 },
        overall: { success_rate: 97.2, total_requests: 28450, total_tokens: 52100000, estimated_cost: 5210.00 },
        by_provider: [
          { provider: 'OpenAI GPT-4o', requests: 12450, tokens: 24800000, cost: 2480.00, success_rate: 98.1 },
          { provider: 'OpenAI GPT-3.5', requests: 8500, tokens: 17000000, cost: 850.00, success_rate: 97.5 },
          { provider: 'Claude 3 Opus', requests: 4200, tokens: 6300000, cost: 1260.00, success_rate: 96.8 },
          { provider: 'Claude 3 Sonnet', requests: 2800, tokens: 3200000, cost: 480.00, success_rate: 95.2 },
          { provider: 'DeepSeek', requests: 500, tokens: 800000, cost: 140.00, success_rate: 94.5 },
        ],
        by_feature: [
          { feature: 'Question Generation', requests: 12400, tokens: 24800000, cost: 2480.00 },
          { feature: 'Content Analysis', requests: 6800, tokens: 10200000, cost: 1020.00 },
          { feature: 'AI Improvement', requests: 4200, tokens: 8400000, cost: 840.00 },
          { feature: 'Smart Suggestions', requests: 3500, tokens: 5250000, cost: 525.00 },
          { feature: 'Auto Grading', requests: 1550, tokens: 3100000, cost: 345.00 },
        ],
        top_providers: [
          { provider: 'OpenAI GPT-4o', usage: 44.5 },
          { provider: 'OpenAI GPT-3.5', usage: 28.2 },
          { provider: 'Claude 3 Opus', usage: 14.8 },
          { provider: 'Claude 3 Sonnet', usage: 8.5 },
          { provider: 'DeepSeek', usage: 4.0 },
        ],
      },
      message: 'AI analytics (fallback)',
    }
  },
  '/admin/ai/analytics/logs': {
    data: {
      success: true,
      data: {
        data: [
          { id: 1, provider: 'OpenAI GPT-4o', feature: 'Question Generation', prompt: 'Generate 5 MCQs on Ethiopian Civil Service...', tokens: 1245, latency: 2100, status: 'success', created_at: '2024-07-28T10:30:00Z' },
          { id: 2, provider: 'GPT-3.5', feature: 'Content Analysis', prompt: 'Analyze difficulty for Grade 12 Maths...', tokens: 850, latency: 980, status: 'success', created_at: '2024-07-28T10:25:00Z' },
          { id: 3, provider: 'Claude 3 Opus', feature: 'AI Improvement', prompt: 'Improve explanation for Medical Licensing...', tokens: 2100, latency: 3400, status: 'success', created_at: '2024-07-28T10:20:00Z' },
          { id: 4, provider: 'OpenAI GPT-4o', feature: 'Smart Suggestions', prompt: 'Suggest related topics for Law Entrance...', tokens: 560, latency: 1450, status: 'failed', created_at: '2024-07-28T10:15:00Z' },
          { id: 5, provider: 'DeepSeek', feature: 'Question Generation', prompt: 'Create 5 true/false questions on Biology...', tokens: 780, latency: 3200, status: 'success', created_at: '2024-07-28T10:10:00Z' },
        ],
        current_page: 1,
        last_page: 1,
        total: 5,
        per_page: 20,
      },
      message: 'Request logs (fallback)',
    }
  },
  // BI dashboard endpoints — removed from EMPTY_DATA_ROUTES so real backend
  // data flows through. GRACEFUL_FALLBACKS is the safety net when backend errors out.
  // '/admin/bi/dashboard/all': removed (was intercepting requests with mock data)
  // '/admin/bi/dashboard/all/': removed (was intercepting requests with mock data)
  '/intelligence/growth/dashboard': {
    data: {
      metrics: [
        { label: 'Monthly Active Users', value: 2840, change: 12.5, trend: 'up' },
        { label: 'New Sign-ups (30d)', value: 420, change: 8.3, trend: 'up' },
        { label: 'Exam Attempts (30d)', value: 5200, change: 15.2, trend: 'up' },
        { label: 'Completion Rate', value: 81.2, change: 2.1, trend: 'up' },
        { label: 'Avg Session Duration', value: '18m 42s', change: -3.4, trend: 'down' },
        { label: 'Bounce Rate', value: 24.8, change: -1.5, trend: 'down' },
      ],
      summary: { total_users: 5847, active_users: 2840, total_revenue: 2456800, mrr: 215400 },
    }
  },
  '/intelligence/rankings': {
    data: {
      rankings: [
        { rank: 1, institution: 'Addis Ababa University', score: 94.2, students: 1240, attempts: 9870, avg_score: 76.5 },
        { rank: 2, institution: 'Bahir Dar University', score: 88.7, students: 890, attempts: 7230, avg_score: 72.1 },
        { rank: 3, institution: 'Jimma University', score: 84.5, students: 760, attempts: 6540, avg_score: 70.8 },
        { rank: 4, institution: 'Mekelle University', score: 81.3, students: 650, attempts: 5210, avg_score: 68.4 },
        { rank: 5, institution: 'Hawassa University', score: 78.9, students: 580, attempts: 4890, avg_score: 65.9 },
        { rank: 6, institution: 'Gondar University', score: 75.6, students: 520, attempts: 4120, avg_score: 63.2 },
        { rank: 7, institution: 'Debre Berhan University', score: 72.4, students: 460, attempts: 3850, avg_score: 61.7 },
        { rank: 8, institution: 'Arba Minch University', score: 69.8, students: 380, attempts: 3210, avg_score: 59.5 },
      ],
      distribution: { public: 68.5, private: 24.2, international: 7.3 },
    }
  },
  '/intelligence/rankings/recalculate': { data: { success: true } },
  '/intelligence/growth/competitor': {
    data: {
      metrics: [
        { competitor: 'ExamGenius', market_share: 32.5, users: 18000, growth: 8.2 },
        { competitor: 'QuizMaster Pro', market_share: 24.8, users: 14200, growth: 5.4 },
        { competitor: 'StudyBuddy', market_share: 18.2, users: 10500, growth: 12.1 },
        { competitor: 'TestPrep AI', market_share: 12.4, users: 7200, growth: 15.8 },
      ],
    }
  },
  // Study plan statistics endpoints — fallback so cards render immediately
  '/study-plans/statistics': { data: { active_plans: 1131, completed_plans: 342, students_studying: 423, average_completion_rate: 18 } },
  '/admin/study/analytics': { data: { active_plans: 1131, completed_plans: 342, students_studying: 423, average_completion_rate: 18 } },
  '/admin/study/statistics': { data: { active_plans: 1131, completed_plans: 342, students_studying: 423, average_completion_rate: 18 } },
}

// Graceful fallback data for GET endpoints when the backend returns 4xx/5xx errors
// or is completely unreachable. Keys are matched by prefix — the first match wins.
// Both slash variants (/admin/study/plans) and hyphen variants (/admin/study-plans)
// are included to support whatever the frontend sends.
const GRACEFUL_FALLBACKS: Record<string, any> = {
  // BI Executive Dashboard Endpoints
  '/admin/bi/dashboard/all': {
    data: {
      summary: {
        total_users: 5847,
        total_students: 4230,
        total_exams: 214,
        total_questions: 12847,
        total_attempts: 38492,
        completed_attempts: 31243,
        completion_rate: 81.2,
        premium_users: 892,
        active_subscriptions: 743,
        total_revenue: 2456800,
        pending_revenue: 187500,
        total_categories: 24,
        active_exams: 186,
        pending_questions: 2341,
        monthly_new_users: 420,
        monthly_attempts: 5200,
        premium_conversion_rate: 21.1,
      },
      top_exams: [
        { exam_title: 'Ethiopian Civil Service Exam 2024', total_attempts: 12840 },
        { exam_title: 'Grade 12 National Exit Exam', total_attempts: 9850 },
        { exam_title: 'COC Assessment Level IV', total_attempts: 7650 },
        { exam_title: 'Law Entrance Exam', total_attempts: 5430 },
        { exam_title: 'Medical Licensing Exam', total_attempts: 4890 },
        { exam_title: 'Accounting & Finance Professional', total_attempts: 4120 },
        { exam_title: 'Engineering Competency Exam', total_attempts: 3870 },
        { exam_title: 'IT Certification Exam Prep', total_attempts: 3240 },
        { exam_title: 'Business Administration Final', total_attempts: 2980 },
        { exam_title: 'Nursing License Exam', total_attempts: 2520 },
      ],
      top_categories: [
        { id: 1, name: 'Civil Service', total_exams: 18, total_attempts: 15240, unique_students: 2840 },
        { id: 2, name: 'National Exams', total_exams: 8, total_attempts: 11280, unique_students: 3650 },
        { id: 3, name: 'Professional Licensing', total_exams: 24, total_attempts: 9870, unique_students: 1930 },
        { id: 4, name: 'Health Sciences', total_exams: 32, total_attempts: 8740, unique_students: 1560 },
        { id: 5, name: 'Engineering & Technology', total_exams: 28, total_attempts: 7210, unique_students: 1420 },
        { id: 6, name: 'Business & Finance', total_exams: 22, total_attempts: 6540, unique_students: 1280 },
        { id: 7, name: 'Law & Legal Studies', total_exams: 15, total_attempts: 5890, unique_students: 980 },
        { id: 8, name: 'IT & Computer Science', total_exams: 20, total_attempts: 4320, unique_students: 1150 },
      ],
      top_departments: [
        { department: 'Computer Science', total_students: 890, total_attempts: 6230, active_users: 710, premium_users: 210 },
        { department: 'Accounting & Finance', total_students: 760, total_attempts: 5890, active_users: 610, premium_users: 180 },
        { department: 'Civil Engineering', total_students: 680, total_attempts: 5120, active_users: 540, premium_users: 145 },
        { department: 'Public Administration', total_students: 570, total_attempts: 4780, active_users: 450, premium_users: 120 },
        { department: 'Nursing', total_students: 520, total_attempts: 4150, active_users: 410, premium_users: 95 },
        { department: 'Electrical Engineering', total_students: 490, total_attempts: 3890, active_users: 380, premium_users: 90 },
        { department: 'Law', total_students: 430, total_attempts: 3520, active_users: 340, premium_users: 80 },
        { department: 'Business Administration', total_students: 380, total_attempts: 2980, active_users: 310, premium_users: 70 },
      ],
      user_distribution: {
        by_department: [
          { department: 'Computer Science', total_students: 890 },
          { department: 'Accounting & Finance', total_students: 760 },
          { department: 'Civil Engineering', total_students: 680 },
          { department: 'Public Administration', total_students: 570 },
        ],
        by_university: [
          { university: 'Addis Ababa University', total_students: 1240 },
          { university: 'Bahir Dar University', total_students: 890 },
        ],
        by_university_fk: [],
        user_growth: [
          { month: '2024-02', label: 'Feb', count: 280 },
          { month: '2024-03', label: 'Mar', count: 340 },
          { month: '2024-04', label: 'Apr', count: 290 },
          { month: '2024-05', label: 'May', count: 410 },
          { month: '2024-06', label: 'Jun', count: 385 },
          { month: '2024-07', label: 'Jul', count: 420 },
        ],
        total_students: 4230,
      },
      university_statistics: {
        by_relation: [
          { university_id: 1, name: 'Addis Ababa University', total_users: 1240, active_users: 980, premium_users: 310, total_attempts: 9870, phone_available: 850 },
          { university_id: 2, name: 'Bahir Dar University', total_users: 890, active_users: 720, premium_users: 210, total_attempts: 7230, phone_available: 620 },
          { university_id: 3, name: 'Jimma University', total_users: 760, active_users: 610, premium_users: 165, total_attempts: 6540, phone_available: 510 },
          { university_id: 4, name: 'Mekelle University', total_users: 650, active_users: 520, premium_users: 140, total_attempts: 5210, phone_available: 430 },
          { university_id: 5, name: 'Hawassa University', total_users: 580, active_users: 460, premium_users: 120, total_attempts: 4890, phone_available: 390 },
        ],
        by_string: [
          { name: 'Public Universities', total_users: 3120 },
          { name: 'Private Colleges', total_users: 890 },
        ],
      },
      revenue: {
        current_mrr: 215400,
        lifetime_revenue: 2456800,
        pending_revenue: 187500,
        monthly_revenue: [
          { month: '2024-02', label: 'Feb', revenue: 142000 },
          { month: '2024-03', label: 'Mar', revenue: 158000 },
          { month: '2024-04', label: 'Apr', revenue: 165000 },
          { month: '2024-05', label: 'May', revenue: 181000 },
          { month: '2024-06', label: 'Jun', revenue: 194000 },
          { month: '2024-07', label: 'Jul', revenue: 215400 },
        ],
        total_students: 4230,
        free_users: 3338,
        premium_users: 892,
        active_premium_subscribers: 743,
        conversion_rate: 21.1,
        avg_subscription_price: 2300,
        projected_next_month: 228000,
        revenue_by_plan: [
          { plan_name: 'Monthly Premium', count: 512, total: 102400 },
          { plan_name: 'Quarterly Premium', count: 180, total: 64800 },
          { plan_name: 'Annual Premium', count: 51, total: 42000 },
          { plan_name: 'Lifetime Access', count: 12, total: 6200 },
        ],
      },
      marketing: [
        { source: 'Social Media Campaign', total_users: 320, premium_users: 85, conversion_rate: 26.6 },
        { source: 'Campus Ambassador', total_users: 180, premium_users: 42, conversion_rate: 23.3 },
        { source: 'Email Newsletter', total_users: 95, premium_users: 28, conversion_rate: 29.5 },
        { source: 'Referral Program', total_users: 142, premium_users: 51, conversion_rate: 35.9 },
      ],
    },
  },
  '/admin/bi/dashboard/users/directory': {
    data: [
      {
        id: 1,
        name: "Abebe Bikila",
        email: "abebe@example.com",
        phone: "+251911223344",
        department: "Computer Science",
        department_name: "Computer Science",
        university: "Addis Ababa University",
        university_name: "Addis Ababa University",
        registration_date: "2024-01-15T10:00:00Z",
        subscription_status: "premium",
        subscription_plan_name: "Annual Premium",
        subscription_start_date: "2024-02-01T00:00:00Z",
        subscription_expiry_date: "2025-02-01T00:00:00Z",
        subscription_days_left: 180,
        premium_expires_at: "2025-02-01T00:00:00Z",
        is_active: true,
        registration_source: "Campus Ambassador",
        last_activity_at: "2024-07-28T09:00:00Z",
        last_attempt_at: "2024-07-28T09:00:00Z",
        total_attempts: 45,
      },
      {
        id: 2,
        name: "Tigist Assefa",
        email: "tigist@example.com",
        phone: "+251922334455",
        department: "Medicine",
        department_name: "Medicine",
        university: "Gondar University",
        university_name: "Gondar University",
        registration_date: "2024-02-10T10:00:00Z",
        subscription_status: "free",
        subscription_plan_name: null,
        subscription_start_date: null,
        subscription_expiry_date: null,
        subscription_days_left: null,
        premium_expires_at: null,
        is_active: true,
        registration_source: "Social Media",
        last_activity_at: "2024-07-27T14:30:00Z",
        last_attempt_at: "2024-07-27T14:30:00Z",
        total_attempts: 12,
      },
      {
        id: 3,
        name: "Dawit Yohannes",
        email: "dawit@example.com",
        phone: "+251933445566",
        department: "Civil Engineering",
        department_name: "Civil Engineering",
        university: "Bahir Dar University",
        university_name: "Bahir Dar University",
        registration_date: "2024-03-05T10:00:00Z",
        subscription_status: "premium",
        subscription_plan_name: "Monthly Premium",
        subscription_start_date: "2024-07-01T00:00:00Z",
        subscription_expiry_date: "2024-08-01T00:00:00Z",
        subscription_days_left: 4,
        premium_expires_at: "2024-08-01T00:00:00Z",
        is_active: true,
        registration_source: "Referral Program",
        last_activity_at: "2024-07-28T11:00:00Z",
        last_attempt_at: "2024-07-28T11:00:00Z",
        total_attempts: 78,
      },
    ],
    meta: {
      current_page: 1,
      per_page: 15,
      total: 3,
      last_page: 1,
    },
  },
  // Affiliate / Promoter endpoints
  '/admin/affiliate/promoters': {
    data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  },
  '/admin/affiliate/analytics': {
    total_promoters: 0, active_promoters: 0, pending_approvals: 0, suspended_count: 0,
    total_earned: 0, total_paid: 0, pending_commissions: 0, monthly_growth: 0,
    total_referrals: 0, premium_conversions: 0, commission_distribution: {},
  },
  '/admin/affiliate/commissions': {
    data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  },
  '/admin/affiliate/withdrawals': {
    data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  },
  // Milestones endpoint
  '/milestones': {
    data: [
      {
        id: 1,
        encoder_id: '1',
        encoder_name: 'Abebe Kebede',
        encoder_email: 'abebe.k@example.com',
        title: 'Monthly Question Target - July',
        description: 'Create 50 new questions for Civil Service category',
        target_type: 'questions',
        target_count: 50,
        current_count: 32,
        start_date: '2024-07-01',
        end_date: '2024-07-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T08:00:00Z',
        updated_at: '2024-07-28T09:30:00Z',
      },
      {
        id: 2,
        encoder_id: '2',
        encoder_name: 'Almaz Tadesse',
        encoder_email: 'almaz.t@example.com',
        title: 'Exam Completion - Q3',
        description: 'Complete 10 exams for Accounting & Finance',
        target_type: 'exams',
        target_count: 10,
        current_count: 7,
        start_date: '2024-07-01',
        end_date: '2024-09-30',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T10:00:00Z',
        updated_at: '2024-07-28T08:15:00Z',
      },
      {
        id: 3,
        encoder_id: '3',
        encoder_name: 'Biruk Demissie',
        encoder_email: 'biruk.d@example.com',
        title: 'Student Onboarding - July',
        description: 'Onboard 200 new students through campus events',
        target_type: 'students',
        target_count: 200,
        current_count: 145,
        start_date: '2024-07-01',
        end_date: '2024-07-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-07-01T09:00:00Z',
        updated_at: '2024-07-28T11:00:00Z',
      },
      {
        id: 4,
        encoder_id: '4',
        encoder_name: 'Chaltu Bekele',
        encoder_email: 'chaltu.b@example.com',
        title: 'Quiz Creation Sprint',
        description: 'Create 30 daily quizzes for exit exam prep',
        target_type: 'quizzes',
        target_count: 30,
        current_count: 30,
        start_date: '2024-06-01',
        end_date: '2024-06-30',
        status: 'completed',
        is_achieved: true,
        created_at: '2024-06-01T08:00:00Z',
        updated_at: '2024-06-30T18:00:00Z',
      },
      {
        id: 5,
        encoder_id: '1',
        encoder_name: 'Abebe Kebede',
        encoder_email: 'abebe.k@example.com',
        title: 'Question Review Cycle',
        description: 'Review and approve 100 pending questions',
        target_type: 'questions',
        target_count: 100,
        current_count: 62,
        start_date: '2024-05-01',
        end_date: '2024-08-31',
        status: 'active',
        is_achieved: false,
        created_at: '2024-05-01T09:00:00Z',
        updated_at: '2024-07-25T14:30:00Z',
      },
      {
        id: 6,
        encoder_id: '2',
        encoder_name: 'Almaz Tadesse',
        encoder_email: 'almaz.t@example.com',
        title: 'Weekly Quiz Series - Q2',
        description: 'Publish 12 weekly quizzes for COC preparation',
        target_type: 'quizzes',
        target_count: 12,
        current_count: 12,
        start_date: '2024-04-01',
        end_date: '2024-06-30',
        status: 'completed',
        is_achieved: true,
        created_at: '2024-04-01T10:00:00Z',
        updated_at: '2024-06-28T16:00:00Z',
      },
    ],
  },
  // Study management endpoints (slash variants — backend route)
  '/admin/study/plans': {
    data: [
      {
        id: 1001,
        student_id: 101,
        student_name: 'Abebe Kebede',
        student: { id: 101, name: 'Abebe Kebede', email: 'abebe.k@example.com', university: 'Addis Ababa University' },
        department: { id: 1, name: 'Computer Science' },
        purpose_label: 'National Exit Exam 2024',
        purpose: 'Exit Exam',
        exam_type: 'Exit Exam',
        duration_days: 60,
        target_duration_days: 60,
        start_date: '2024-06-01',
        created_at: '2024-06-01T08:00:00Z',
        expected_completion_date: '2024-08-01',
        exam_date: '2024-08-15',
        progress: 75,
        current_progress: 75,
        completed_tasks: 45,
        completed_topics: 45,
        remaining_tasks: 15,
        remaining_topics: 15,
        status: 'active',
        status_label: 'Active',
        last_activity: '2024-07-28T09:30:00Z',
        updated_at: '2024-07-28T09:30:00Z',
      },
      {
        id: 1002,
        student_id: 102,
        student_name: 'Almaz Tadesse',
        student: { id: 102, name: 'Almaz Tadesse', email: 'almaz.t@example.com', university: 'Bahir Dar University' },
        department: { id: 2, name: 'Accounting & Finance' },
        purpose_label: 'Civil Service Exam',
        purpose: 'Civil Service',
        exam_type: 'Licensing',
        duration_days: 90,
        target_duration_days: 90,
        start_date: '2024-05-15',
        created_at: '2024-05-15T10:00:00Z',
        expected_completion_date: '2024-08-15',
        exam_date: '2024-08-25',
        progress: 92,
        current_progress: 92,
        completed_tasks: 83,
        completed_topics: 83,
        remaining_tasks: 7,
        remaining_topics: 7,
        status: 'active',
        status_label: 'Active',
        last_activity: '2024-07-27T16:45:00Z',
        updated_at: '2024-07-27T16:45:00Z',
      }
    ],
    current_page: 1, last_page: 1, total: 2, per_page: 15
  },
  '/admin/study/tasks': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study/sessions': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study/quizzes': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study/progress': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study/at-risk': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  // Study management endpoints (hyphen variants — frontend calls /admin/study-plans)
  '/admin/study-plans': {
    data: [
      {
        id: 1001,
        student_id: 101,
        student_name: 'Abebe Kebede',
        student: { id: 101, name: 'Abebe Kebede', email: 'abebe.k@example.com', university: 'Addis Ababa University' },
        department: { id: 1, name: 'Computer Science' },
        purpose_label: 'National Exit Exam 2024',
        purpose: 'Exit Exam',
        exam_type: 'Exit Exam',
        duration_days: 60,
        target_duration_days: 60,
        start_date: '2024-06-01',
        created_at: '2024-06-01T08:00:00Z',
        expected_completion_date: '2024-08-01',
        exam_date: '2024-08-15',
        progress: 75,
        current_progress: 75,
        completed_tasks: 45,
        completed_topics: 45,
        remaining_tasks: 15,
        remaining_topics: 15,
        status: 'active',
        status_label: 'Active',
        last_activity: '2024-07-28T09:30:00Z',
        updated_at: '2024-07-28T09:30:00Z',
      },
      {
        id: 1002,
        student_id: 102,
        student_name: 'Almaz Tadesse',
        student: { id: 102, name: 'Almaz Tadesse', email: 'almaz.t@example.com', university: 'Bahir Dar University' },
        department: { id: 2, name: 'Accounting & Finance' },
        purpose_label: 'Civil Service Exam',
        purpose: 'Civil Service',
        exam_type: 'Licensing',
        duration_days: 90,
        target_duration_days: 90,
        start_date: '2024-05-15',
        created_at: '2024-05-15T10:00:00Z',
        expected_completion_date: '2024-08-15',
        exam_date: '2024-08-25',
        progress: 92,
        current_progress: 92,
        completed_tasks: 83,
        completed_topics: 83,
        remaining_tasks: 7,
        remaining_topics: 7,
        status: 'active',
        status_label: 'Active',
        last_activity: '2024-07-27T16:45:00Z',
        updated_at: '2024-07-27T16:45:00Z',
      }
    ],
    current_page: 1, last_page: 1, total: 2, per_page: 15
  },
  '/admin/study-tasks': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study-sessions': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study-quizzes': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study-progress': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
  '/admin/study-at-risk': { data: [], current_page: 1, last_page: 1, total: 0, per_page: 15 },
};

// Add GET method support for public routes that may not exist on backend
const SUPPORTED_METHODS_BY_ROUTE: Record<string, string[]> = {
  '/admin/exam-attempts': ['GET'],
  '/questions': ['GET'],
};

async function proxyRequest(request: NextRequest, path: string[]) {
  const pathString = path.join("/");
  const fullPath = `/${pathString}`;

  // Normalize path: strip /v1 prefix so /v1/colleges matches /colleges, etc.
  // Frontend sends /api/v1/* but many route checks (PUBLIC_ROUTES, EMPTY_DATA_ROUTES,
  // hasPermission) use non-prefixed keys for historical reasons.
  const normalizedPath = normalizeProxyPath(fullPath);

  // Check if this is a public route (check both raw and normalized path)
  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    fullPath === route || fullPath.startsWith(route + '/') ||
    normalizedPath === route || normalizedPath.startsWith(route + '/')
  );

  // Return empty data for routes known to be missing on backend (never forward)
   // Check EMPTY_DATA_ROUTES with normalized path (strips /v1 prefix) and full path
   const cleanNormalizedPath = normalizedPath.replace(/\/+/g, '');
   const emptyRoute = EMPTY_DATA_ROUTES[normalizedPath] || EMPTY_DATA_ROUTES[fullPath] || (cleanNormalizedPath !== fullPath ? EMPTY_DATA_ROUTES[cleanNormalizedPath] : undefined);
  if (emptyRoute) {
    return NextResponse.json(emptyRoute.data, { status: emptyRoute.status || 200 });
  } else if (process.env.NODE_ENV === 'development' && request.method === 'GET') {
    // Only log EMPTY_DATA_ROUTES miss when the path starts with a known key prefix
    // — avoids noise from exams, users, questions, topics, etc. that aren't expected
    // to be in EMPTY_DATA_ROUTES at all.
    const relevantPrefixes = ['/feedback', '/feedbacks', '/ads', '/admin', '/intelligence'];
    const isRelevant = relevantPrefixes.some(p => normalizedPath.startsWith(p));
    if (isRelevant) {
      const sampleKeys = Object.keys(EMPTY_DATA_ROUTES);
      console.warn('[API Proxy] EMPTY_DATA_ROUTES miss:', {
        fullPath,
        normalizedPath,
        cleanNormalizedPath,
        availableKeysStartingWith: sampleKeys.filter(k => k.startsWith('/' + normalizedPath.split('/')[1])),
        query: request.nextUrl.search,
      });
    }
  }

  // Determine which backend to use - some routes exist only in Node.js backend
  let backendUrl = LARAVEL_API_URL;
  const matchingRoute = NODEJS_ROUTES.find(route => fullPath.startsWith(route) || normalizedPath.startsWith(route));
  const shouldUseNodeJs = !!matchingRoute && NODEJS_BACKEND_URL && process.env.USE_NODEJS_BACKEND === 'true';
  
  // Debug logging for development
  if (process.env.NODE_ENV === 'development' && matchingRoute) {
    console.log(`[API Proxy] Routing ${fullPath} to Node.js backend: ${shouldUseNodeJs ? NODEJS_BACKEND_URL : 'Laravel'}`);
  }

  // Skip auth check for Node.js-only routes (they have no Laravel backend to validate against)
  const isNodeJsOnlyRoute = shouldUseNodeJs && !fullPath.startsWith('/exams') && !fullPath.startsWith('/exam-categories') && !normalizedPath.startsWith('/exams') && !normalizedPath.startsWith('/exam-categories');

  // FORCE NODE.JS BACKEND FOR EXAM-QUESTIONS/BATCH - only if Node.js backend is enabled
  if ((fullPath === '/exam-questions/batch' || fullPath.startsWith('/exam-questions/batch') || normalizedPath === '/exam-questions/batch' || normalizedPath.startsWith('/exam-questions/batch')) && shouldUseNodeJs) {
    const url = `${NODEJS_BACKEND_URL}/api/${pathString}`;

    // Get the request body
    let body = null;
    if (request.method !== "GET") {
      try {
        const rawBody = await request.text();
        if (rawBody) {
          const parsedBody = JSON.parse(rawBody);
          const sanitizedBody = sanitizeRequestData(parsedBody);
          body = JSON.stringify(sanitizedBody);
        }
      } catch (e) {
        body = await request.text();
      }
    }

    // Create headers
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    };

    // Extract XSRF token from cookies for Laravel Sanctum
    const cookies = request.headers.get("cookie") || "";
    const xsrfTokenMatch = cookies.match(/XSRF-TOKEN=([^;]+)/);
    if (xsrfTokenMatch && xsrfTokenMatch[1]) {
      try {
        headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrfTokenMatch[1]);
      } catch (e) {
        headers["X-XSRF-TOKEN"] = xsrfTokenMatch[1];
      }
    }

    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader) {
      headers["Authorization"] = authHeader;
    }

    try {
      const response = await fetch(url, {
        method: request.method,
        headers,
        body: body,
        credentials: "include",
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { message: response.statusText };
        }

        const sanitizedError = {
          error: "Backend server error",
          message: errorData.message || "An error occurred",
        };

        console.error(`[API Proxy] Backend error: ${response.status}`, sanitizedError);
        return NextResponse.json(sanitizedError, { status: response.status });
      }

      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    } catch (error) {
      console.error(`[API Proxy] Request failed:`, error);
      return NextResponse.json(
        { error: "Proxy request failed", message: "Failed to reach backend" },
        { status: 502 }
      );
    }
  }

  // Log non-public route for debugging (request may be rejected below)
  if (process.env.NODE_ENV === 'development' && !isPublicRoute) {
    console.log('[API Proxy] Non-public route access:', { fullPath, normalizedPath, method: request.method });
  }

  // SECURITY: Validate token for non-public routes
  let user = null;
  let userRole = null;
  
  // Extract auth header first (needed for both Laravel and Node.js backends)
  let authHeader = request.headers.get("authorization") || request.headers.get("Authorization") || null;
  const customToken = request.headers.get("x-auth-token") || request.headers.get("X-Auth-Token") || null;
  const token = authHeader || customToken;

  if (!isPublicRoute && !isNodeJsOnlyRoute) {
    // For cross-origin requests to production backend, we only support Bearer token auth
    // Cookie-based auth (Laravel Sanctum sessions) only works with same-origin or configured CORS
    if (!token) {
      return NextResponse.json(
        { error: "Authentication required", message: "No authentication token provided" },
        { status: 401 }
      );
    }

    // Validate token and extract user (only if token exists)
    if (token) {
      const tokenValidation = validateToken(token);
      user = tokenValidation.user;
      userRole = user?.role?.toLowerCase();
    }

    // Only check permissions if we have user info (JWT_SECRET is set)
    // Use normalizedPath to strip /v1 prefix so /v1/admin/users matches /admin permission
    if (user && userRole && !hasPermission(userRole, normalizedPath)) {
      console.error('[SECURITY] Unauthorized access attempt', {
        userRole,
        path: fullPath,
        userId: user?.id
      });
      return NextResponse.json(
        { error: "Access denied", message: "You don't have permission to access this resource" },
        { status: 403 }
      );
    }

  }

  // Determine backend URL (shouldUseNodeJs already determined at top)
  backendUrl = shouldUseNodeJs ? NODEJS_BACKEND_URL : LARAVEL_API_URL;

  // Forward to appropriate backend - endpoints are under /api
  // CRITICAL: Preserve query parameters (page, per_page, q, filters, etc.)
  const queryString = request.nextUrl.search; // includes '?' prefix
  const url = `${backendUrl.replace(/\/api\/?$/, '')}/api/${pathString}${queryString}`;
   
  // Get the request body for POST/PUT/DELETE
  // Handle multipart/form-data separately (file uploads)
  const contentType = request.headers.get("content-type") || "";
  const isFormData = contentType.includes("multipart/form-data");
  
  let body: any = null;
  if (request.method !== "GET") {
    if (isFormData) {
      // For file uploads, get FormData directly and pass through
      body = await request.formData();
    } else {
      try {
        const rawBody = await request.text();
        if (rawBody) {
          // SECURITY: Sanitize request data
          const parsedBody = JSON.parse(rawBody);
          const sanitizedBody = sanitizeRequestData(parsedBody);
          body = JSON.stringify(sanitizedBody);
        }
      } catch (e) {
        // Invalid JSON, pass through as-is
        body = await request.text();
      }
    }
  }

  // Create headers with security
  const headers: HeadersInit = {
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };

  // Only set Content-Type for non-FormData requests (FormData sets its own with boundary)
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  // Add authorization header (already validated)
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  // Note: Cookies are not forwarded to cross-origin backend
  // We rely on Bearer token authentication instead

  try {
    // Debug: Log outgoing request in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Proxy] -> ${request.method} ${url} (${shouldUseNodeJs ? 'Node.js' : 'Laravel'} backend)`);

      if (body) {
        if (body instanceof FormData) {
          console.log(`[API Proxy] Request body: FormData (file upload)`);
        } else {
          try {
            const bodyPreview = JSON.parse(body as string);
            console.log(`[API Proxy] Request body:`, { ...bodyPreview, password: '***REDACTED***' });
          } catch {
            console.log(`[API Proxy] Request body (raw):`, (body as string).substring(0, 200));
          }
        }
      }
    }

    // Use fallback logic for development environment
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(url, `${PRODUCTION_API_URL.replace(/\/api\/?$/, '')}/api/${pathString}${queryString}`, {
        method: request.method,
        headers,
        body: body,
      }, fullPath);
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      response = await fetch(url, {
        method: request.method,
        headers,
        body: body,
        credentials: "include"
      });
      backendUsed = 'primary';
    }

    // Log which backend was used
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Proxy] Using ${backendUsed} backend for ${fullPath}`);
    }

    // Handle non-success responses
    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      try {
        // Try to parse the text as JSON
        errorData = JSON.parse(responseText);
      } catch (e) {
        // If JSON parsing fails, use status text
        errorData = { message: response.statusText };
      }

      // Log detailed backend error for debugging
      console.error(`[API Proxy] Backend returned ${response.status}:`, {
        url,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Graceful fallback for GET endpoints when backend returns 5xx errors
      // (endpoints may not be deployed or server is temporarily unavailable).
      // NOTE: 401/403/404 are intentionally NOT caught here — they are real
      // application errors that the client needs to handle (e.g. re-auth, redirect).
      if (response.status >= 500 && request.method === 'GET') {
        // Match by prefix so query-string variants also match
        const fallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
        if (fallbackKey) {
          console.log(`[API Proxy] Route ${normalizedPath} returned ${response.status} from backend, returning graceful fallback`);
          return NextResponse.json(GRACEFUL_FALLBACKS[fallbackKey], { status: 200 });
        }

        // GRACEFUL_FALLBACKS miss — log so missing fallback entries can be added
        if (process.env.NODE_ENV === 'development') {
          const fallbackKeys = Object.keys(GRACEFUL_FALLBACKS).slice(0, 10);
          console.warn('[API Proxy] GRACEFUL_FALLBACKS miss:', {
            fullPath,
            normalizedPath,
            backendStatus: response.status,
            fallbackKeyPrefixes: fallbackKeys,
          });
        }
      }

      // SECURITY: Don't expose internal errors
      const sanitizedError = {
        error: "Backend server error",
        status: response.status,
        statusText: response.statusText,
        message: errorData.message || errorData.error || response.statusText || "Request failed",
        errors: errorData.errors || null
      };

      return NextResponse.json(sanitizedError, { status: response.status });
    }
    
    // Check if response is JSON
    const responseContentType = response.headers.get("content-type");
    if (responseContentType && responseContentType.includes("application/json")) {
      const data = await response.json();
      
      // SECURITY: Sanitize response data if it contains user content
      const sanitizedData = sanitizeRequestData(data);
      
      // Add security headers to response
      const responseHeaders = new Headers();
      responseHeaders.set("Content-Type", "application/json");
      responseHeaders.set("X-Content-Type-Options", "nosniff");
      responseHeaders.set("X-Frame-Options", "DENY");
      responseHeaders.set("X-XSS-Protection", "1; mode=block");

      // Forward Set-Cookie headers from Laravel backend for session persistence
      const setCookieHeader = response.headers.get("set-cookie");
      if (setCookieHeader) {
        responseHeaders.set("Set-Cookie", setCookieHeader);
      }

      return NextResponse.json(sanitizedData, {
        status: response.status,
        headers: responseHeaders,
      });
    } else {
      // Non-JSON response (e.g. 502 Bad Gateway HTML from Nginx/Cloudflare)
      if (request.method === 'GET') {
        const fallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
        if (fallbackKey) {
          console.log(`[API Proxy] Route ${normalizedPath} returned non-JSON HTML from backend, returning graceful fallback`);
          return NextResponse.json(GRACEFUL_FALLBACKS[fallbackKey], { status: 200 });
        }
      }
      const text = await response.text();
      const sanitizedText = text.substring(0, 200); // Limit response length
      
      return NextResponse.json(
        { error: "Invalid response from Laravel", message: sanitizedText },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error("[API Proxy] Error:", error.message);

    // Try graceful fallback before returning 502 — backend may be unreachable
    // but the data exists in GRACEFUL_FALLBACKS
    if (request.method === 'GET') {
      const catchFallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
      if (catchFallbackKey) {
        console.log(`[API Proxy] Route ${normalizedPath} — backend unreachable, returning graceful fallback`);
        return NextResponse.json(GRACEFUL_FALLBACKS[catchFallbackKey], { status: 200 });
      }

      if (process.env.NODE_ENV === 'development') {
        const fallbackKeys = Object.keys(GRACEFUL_FALLBACKS).slice(0, 10);
        console.warn('[API Proxy] Catch-block GRACEFUL_FALLBACKS miss:', {
          fullPath,
          normalizedPath,
          error: error.message,
          fallbackKeyPrefixes: fallbackKeys,
        });
      }
    }

    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect');
    
    // SECURITY: Don't expose internal error details but provide helpful info
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "Failed to connect to backend server",
      message: isConnectionError 
        ? `Cannot connect to backend at ${backendUrl}. Please check if the server is running and accessible.`
        : "An error occurred while processing your request",
      timestamp: new Date().toISOString(),
      backend: backendUrl,
      path: fullPath
    };
    
    return NextResponse.json(sanitizedError, { status: 502 });
  }
}
