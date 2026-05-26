import z from 'zod';

// Common validation patterns
export const patterns = {
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  phone: /^\+?[\d\s\-\(\)]+$/,
  password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{}|;:<>?\/~])[A-Za-z\d!@#$%^&*()_+\-=\[\]{}|;:<>?\/~]+$/,
  alphanumeric: /^[a-zA-Z0-9]+$/,
  lettersOnly: /^[a-zA-Z\s]+$/,
  numbersOnly: /^\d+$/,
  slug: /^[a-z0-9-]+$/,
  url: /^https?:\/\/.+/,
};

// Sanitization functions
export const sanitize = {
  // Remove HTML tags and dangerous characters
  html: (input: string): string => {
    if (!input) return '';
    return input
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim();
  },

  // Sanitize for database storage
  db: (input: string): string => {
    if (!input) return '';
    return input
      .replace(/['"\\]/g, '\\$&') // Escape quotes and backslashes
      .replace(/\x00/g, '\\0') // Null bytes
      .replace(/\n/g, '\\n') // Newlines
      .replace(/\r/g, '\\r') // Carriage returns
      .replace(/\t/g, '\\t'); // Tabs
  },

  // Sanitize filenames
  filename: (input: string): string => {
    if (!input) return '';
    return input
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .replace(/_{2,}/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase();
  },

  // Sanitize SQL queries (basic protection)
  sql: (input: string): string => {
    if (!input) return '';
    return input
      .replace(/['"\\]/g, '\\$&')
      .replace(/--/g, '')
      .replace(/;/g, '')
      .trim();
  },
};

// Zod schemas for common validations
export const schemas = {
  // User registration/login
  email: z.string().email('Invalid email address').max(255),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be less than 128 characters')
    .regex(patterns.password, 'Password must contain uppercase, lowercase, number, and special character'),
  
  // Exam data
  examTitle: z.string()
    .min(3, 'Exam title must be at least 3 characters')
    .max(255, 'Exam title must be less than 255 characters')
    .regex(/^[a-zA-Z0-9\s\-_.,!?]+$/, 'Exam title contains invalid characters'),
  
  examDescription: z.string()
    .max(1000, 'Description must be less than 1000 characters')
    .optional(),
  
  totalTime: z.number()
    .min(1, 'Time must be at least 1 minute')
    .max(480, 'Time must be less than 8 hours'),
  
  // Question data
  questionText: z.string()
    .min(5, 'Question must be at least 5 characters')
    .max(2000, 'Question must be less than 2000 characters'),
  
  questionAnswer: z.string()
    .min(1, 'Answer is required')
    .max(1000, 'Answer must be less than 1000 characters'),
  
  questionPoints: z.number()
    .min(1, 'Points must be at least 1')
    .max(100, 'Points must be less than 100'),
  
  // Blog data
  blogTitle: z.string()
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be less than 255 characters'),
  
  blogSlug: z.string()
    .regex(patterns.slug, 'Invalid slug format')
    .optional(),
  
  blogContent: z.string()
    .min(10, 'Content must be at least 10 characters')
    .max(50000, 'Content must be less than 50,000 characters'),
  
  // General text fields
  name: z.string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .regex(patterns.lettersOnly, 'Name can only contain letters'),
  
  subject: z.string()
    .min(3, 'Subject must be at least 3 characters')
    .max(200, 'Subject must be less than 200 characters'),
  
  message: z.string()
    .min(10, 'Message must be at least 10 characters')
    .max(2000, 'Message must be less than 2000 characters'),
};

// Validation functions
export const validate = {
  email: (email: string): { valid: boolean; error?: string } => {
    try {
      schemas.email.parse(email);
      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: error.errors[0]?.message || 'Invalid email' };
    }
  },

  password: (password: string): { valid: boolean; error?: string } => {
    try {
      schemas.password.parse(password);
      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: error.errors[0]?.message || 'Invalid password' };
    }
  },

  examData: (data: any): { valid: boolean; errors?: string[] } => {
    const errors: string[] = [];
    
    if (!data.exam_title || data.exam_title.length < 3) {
      errors.push('Exam title is required and must be at least 3 characters');
    }
    
    if (data.total_time && (data.total_time < 1 || data.total_time > 480)) {
      errors.push('Total time must be between 1 and 480 minutes');
    }
    
    if (data.category_id && (isNaN(data.category_id) || data.category_id < 1)) {
      errors.push('Invalid category selected');
    }
    
    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  },

  questionData: (data: any): { valid: boolean; errors?: string[] } => {
    const errors: string[] = [];
    
    if (!data.question_text || data.question_text.length < 5) {
      errors.push('Question text is required and must be at least 5 characters');
    }
    
    if (!data.answer || data.answer.length < 1) {
      errors.push('Answer is required');
    }
    
    if (data.points && (data.points < 1 || data.points > 100)) {
      errors.push('Points must be between 1 and 100');
    }
    
    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  },

  // Generic validation with custom schema
  custom: <T>(schema: z.ZodSchema<T>, data: unknown): { valid: boolean; data?: T; error?: string } => {
    try {
      const validated = schema.parse(data);
      return { valid: true, data: validated };
    } catch (error: any) {
      return { 
        valid: false, 
        error: error.errors[0]?.message || 'Validation failed' 
      };
    }
  },
};

// Rate limiting utility
export class RateLimiter {
  private requests: Map<string, number[]> = new Map();
  
  constructor(private maxRequests: number, private windowMs: number) {}
  
  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const requests = this.requests.get(identifier) || [];
    
    // Remove old requests outside the window
    const validRequests = requests.filter(time => now - time < this.windowMs);
    
    if (validRequests.length >= this.maxRequests) {
      return false;
    }
    
    // Add current request
    validRequests.push(now);
    this.requests.set(identifier, validRequests);
    
    return true;
  }
  
  reset(identifier?: string): void {
    if (identifier) {
      this.requests.delete(identifier);
    } else {
      this.requests.clear();
    }
  }
}

// Pre-configured rate limiters
export const rateLimiters = {
  login: new RateLimiter(5, 15 * 60 * 1000), // 5 attempts per 15 minutes
  registration: new RateLimiter(3, 60 * 60 * 1000), // 3 attempts per hour
  api: new RateLimiter(100, 60 * 1000), // 100 requests per minute
  upload: new RateLimiter(10, 60 * 1000), // 10 uploads per minute
};

// Security headers utility
export const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

// Content Security Policy
export const csp = {
  'default-src': "'self'",
  'script-src': "'self' 'unsafe-inline' 'unsafe-eval'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: https:",
  'font-src': "'self'",
  'connect-src': "'self' https://ofijan.barakaagroplc.com",
  'frame-src': "'none'",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
};

export default {
  patterns,
  sanitize,
  schemas,
  validate,
  RateLimiter,
  rateLimiters,
  securityHeaders,
  csp,
};
