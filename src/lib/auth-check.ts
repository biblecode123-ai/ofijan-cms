// Authentication utilities to prevent infinite redirects and improve UX

export const isAuthPage = (pathname: string): boolean => {
  return ['/login', '/register', '/forgot-password'].includes(pathname) ||
         pathname.startsWith('/auth/') ||
         pathname.startsWith('/reset-password');
};

export const shouldRedirectToLogin = (isAuthenticated: boolean, pathname: string): boolean => {
  // Don't redirect if already on auth page
  if (isAuthPage(pathname)) {
    return false;
  }
  
  // Don't redirect if not authenticated and not on auth page
  return !isAuthenticated;
};

export const getRedirectPath = (userRole?: string): string => {
  switch (userRole) {
    case 'admin':
      return '/admin/dashboard';
    case 'encoder':
      return '/encoder/dashboard';
    case 'teacher':
      return '/teacher/dashboard';
    case 'student':
      return '/student/dashboard';
    case 'promoter':
      return '/promoter/dashboard';
    default:
      return '/login';
  }
};

export const hasAccessToRoute = (userRole: string, pathname: string): boolean => {
  // Admin can access everything
  if (userRole === 'admin') {
    return true;
  }
  
  // Check role-based access
  if (pathname.startsWith('/admin') && userRole !== 'admin') {
    return false;
  }
  
  if (pathname.startsWith('/encoder') && !['admin', 'encoder'].includes(userRole)) {
    return false;
  }
  
  if (pathname.startsWith('/teacher') && !['admin', 'teacher'].includes(userRole)) {
    return false;
  }
  
  if (pathname.startsWith('/student') && !['admin', 'student'].includes(userRole)) {
    return false;
  }
  
  if (pathname.startsWith('/promoter') && !['admin', 'promoter'].includes(userRole)) {
    return false;
  }
  
  return true;
};
