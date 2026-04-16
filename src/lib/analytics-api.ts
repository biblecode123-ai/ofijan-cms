// Enhanced API service for analytics endpoints with better error handling
import api, { fetchApi } from './api';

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
      
      const response = await fetchApi<any>('/admin/detailed-analytics', {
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
 * Get analytics data - strictly from API (No mocks)
 * @returns Promise<AnalyticsData>
 */
export async function getDetailedAnalyticsWithFallback(): Promise<AnalyticsData> {
  return await getDetailedAnalytics();
}
