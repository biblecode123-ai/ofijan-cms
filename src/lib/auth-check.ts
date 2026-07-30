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
  const role = (userRole || "").toLowerCase();
  switch (role) {
    case "admin":
    case "administrator":
    case "superadmin":
      return "/admin/dashboard";
    case "encoder":
    case "staff":
      return "/encoder/dashboard";
    case "teacher":
    case "faculty":
      return "/teacher/dashboard";
    case "student":
      return "/student/dashboard";
    case "promoter":
      return "/promoter/dashboard";
    default:
      return "/student/dashboard";
  }
};

export const hasAccessToRoute = (userRole: string, pathname: string): boolean => {
  const role = (userRole || "").toLowerCase();

  // Admin can access everything
  if (["admin", "administrator", "superadmin"].includes(role)) {
    return true;
  }
  
  // Check role-based access
  if (pathname.startsWith('/admin') && !["admin", "administrator", "superadmin"].includes(role)) {
    return false;
  }
  
  if (pathname.startsWith('/encoder') && !['admin', 'administrator', 'superadmin', 'encoder', 'staff'].includes(role)) {
    return false;
  }
  
  if (pathname.startsWith('/teacher') && !['admin', 'administrator', 'superadmin', 'teacher', 'faculty'].includes(role)) {
    return false;
  }
  
  if (pathname.startsWith('/student') && !['admin', 'administrator', 'superadmin', 'student'].includes(role)) {
    return false;
  }
  
  if (pathname.startsWith('/promoter') && !['admin', 'administrator', 'superadmin', 'promoter'].includes(role)) {
    return false;
  }
  
  return true;
};
