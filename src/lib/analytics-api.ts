// Enhanced API service for analytics endpoints with better error handling
import { fetchApi } from './api';

export interface AnalyticsData {
  attempts: {
    daily: number;
    weekly: number;
    monthly: number;
    lifetime: number;
  };
  categories: Array<{
    id: number;
    name: string;
    exam_count: number;
    question_count: number;
    student_engagement: number;
    total_attempts: number;
  }>;
  examByCategoryData?: Array<{
    category: string;
    count: number;
  }>;
}

export interface DashboardAnalyticsData {
  averageScore: number;
  completionRate: number;
  mostDifficultCourses: Array<{ courseName: string; averageScore: number }>;
  mostDifficultChapters: Array<{ chapterName: string; averageScore: number; courseName: string }>;
  weakTopics: Array<{ topicName: string; averageScore: number; failureRate: number; chapterName: string }>;
  missedTasks: Array<{ date: string; count: number }>;
}

export interface AnalyticsResponse {
  success: boolean;
  data?: AnalyticsData;
  message?: string;
  error?: string;
}

/**
 * Fetch detailed analytics data with enhanced error handling
 * @param retryCount Number of retry attempts (default: 2)
 * @returns Promise<AnalyticsData>
 */
export async function getDetailedAnalytics(retryCount = 2): Promise<AnalyticsData> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= retryCount; attempt++) {
    try {
      console.log(`[Analytics] Fetching detailed analytics (attempt ${attempt + 1}/${retryCount + 1})`);
      
      const response = await fetchApi('/admin/detailed-analytics', {
        method: 'GET',
        cache: 'no-store', // Always get fresh analytics data
      });
      
      // Handle the response based on our known API format
      if (response && typeof response === 'object') {
        if ('success' in response && response.success === false) {
          // API returned an error response
          const errorResponse = response as AnalyticsResponse;
          throw new Error(errorResponse.message || errorResponse.error || 'Failed to load analytics data');
        }
        
        if ('data' in response) {
          // Success response with data
          const successResponse = response as AnalyticsResponse;
          if (!successResponse.data) {
            throw new Error('Analytics data is empty');
          }
          console.log('[Analytics] Successfully loaded analytics data');
          return successResponse.data;
        }
      }
      
      // Fallback: treat the response as data directly
      if (response && typeof response === 'object' && 'attempts' in response && 'categories' in response) {
        console.log('[Analytics] Successfully loaded analytics data (direct format)');
        return response as AnalyticsData;
      }
      
      throw new Error('Invalid analytics data format received');
      
    } catch (error: any) {
      lastError = error;
      console.error(`[Analytics] Attempt ${attempt + 1} failed:`, error.message);
      
      // Don't retry on authentication errors
      if (error.message.includes('Authentication required') || error.message.includes('401')) {
        throw error;
      }
      
      // Don't retry on the last attempt
      if (attempt === retryCount) {
        break;
      }
      
      // Wait before retrying (exponential backoff)
      const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
      console.log(`[Analytics] Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  // All attempts failed
  const finalError = lastError || new Error('Failed to load analytics data after multiple attempts');
  console.error('[Analytics] All retry attempts failed:', finalError.message);
  
  // Provide user-friendly error messages
  if (finalError.message.includes('500')) {
    throw new Error('The analytics server is currently experiencing issues. Please try again in a few minutes.');
  } else if (finalError.message.includes('403')) {
    throw new Error('You don\'t have permission to access analytics data. Please contact your administrator.');
  } else if (finalError.message.includes('404')) {
    throw new Error('The analytics endpoint is not available. Please check your server configuration.');
  } else {
    throw new Error(finalError.message);
  }
}

/**
 * Get analytics data with fallback to mock data for development
 * @param useFallback Whether to use mock data on failure (default: false)
 * @returns Promise<AnalyticsData>
 */
export async function getDetailedAnalyticsWithFallback(useFallback = false): Promise<AnalyticsData> {
  try {
    return await getDetailedAnalytics();
  } catch (error: any) {
    console.warn('[Analytics] Primary API failed:', error.message);
    
    if (useFallback) {
      console.log('[Analytics] Using fallback mock data');
      return getMockAnalyticsData();
    }
    
    throw error;
  }
}

/**
 * Get mock analytics data for development/testing
 * @returns AnalyticsData
 */
function getMockAnalyticsData(): AnalyticsData {
  return {
    attempts: {
      daily: 45,
      weekly: 312,
      monthly: 1247,
      lifetime: 8934
    },
    categories: [
      {
        id: 1,
        name: 'Mathematics',
        exam_count: 12,
        question_count: 234,
        student_engagement: 89,
        total_attempts: 456
      },
      {
        id: 2,
        name: 'Science',
        exam_count: 8,
        question_count: 156,
        student_engagement: 67,
        total_attempts: 312
      },
      {
        id: 3,
        name: 'History',
        exam_count: 6,
        question_count: 98,
        student_engagement: 45,
        total_attempts: 234
      }
    ],
    examByCategoryData: [
      { category: 'Mathematics', count: 12 },
      { category: 'Science', count: 8 },
      { category: 'History', count: 6 },
      { category: 'English', count: 5 },
      { category: 'Geography', count: 4 },
      { category: 'Arts', count: 3 }
    ]
  };
}

/**
 * Get dashboard analytics data (metrics, difficult areas, etc)
 */
export async function getDashboardAnalytics(filters?: { department?: string, dateRange?: { from: Date, to: Date } }): Promise<DashboardAnalyticsData> {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 800));
  
  // For now, always return mock data
  return getMockDashboardAnalyticsData();
}

function getMockDashboardAnalyticsData(): DashboardAnalyticsData {
  return {
    averageScore: 76.5,
    completionRate: 88.2,
    mostDifficultCourses: [
      { courseName: 'Advanced Calculus', averageScore: 62 },
      { courseName: 'Organic Chemistry', averageScore: 65 },
      { courseName: 'Physics II', averageScore: 68 },
      { courseName: 'Data Structures', averageScore: 71 },
      { courseName: 'Microeconomics', averageScore: 73 },
    ],
    mostDifficultChapters: [
      { chapterName: 'Integration Applications', averageScore: 58, courseName: 'Advanced Calculus' },
      { chapterName: 'Stereochemistry', averageScore: 61, courseName: 'Organic Chemistry' },
      { chapterName: 'Electromagnetism', averageScore: 63, courseName: 'Physics II' },
      { chapterName: 'Red-Black Trees', averageScore: 65, courseName: 'Data Structures' },
    ],
    weakTopics: [
      { topicName: 'Volumes of Revolution', averageScore: 54, failureRate: 42, chapterName: 'Integration Applications' },
      { topicName: 'Enantiomers', averageScore: 56, failureRate: 39, chapterName: 'Stereochemistry' },
      { topicName: 'Maxwell Equations', averageScore: 59, failureRate: 35, chapterName: 'Electromagnetism' },
      { topicName: 'Tree Rotations', averageScore: 61, failureRate: 30, chapterName: 'Red-Black Trees' },
      { topicName: 'Market Failures', averageScore: 64, failureRate: 25, chapterName: 'Externalities' },
    ],
    missedTasks: [
      { date: 'Jan', count: 12 },
      { date: 'Feb', count: 18 },
      { date: 'Mar', count: 15 },
      { date: 'Apr', count: 24 },
      { date: 'May', count: 10 },
      { date: 'Jun', count: 8 },
    ]
  };
}
