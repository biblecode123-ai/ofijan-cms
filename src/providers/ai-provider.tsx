"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";
import { type AIContext } from "@/lib/ai-service";

interface AIContextState {
  context: AIContext | null;
  setContext: (context: AIContext | null) => void;
  isActive: boolean;
  setIsActive: (active: boolean) => void;
  userRole: "admin" | "encoder" | "teacher" | "student" | null;
  setUserRole: (role: "admin" | "encoder" | "teacher" | "student" | null) => void;
}

const AIContextProviderContext = createContext<AIContextState | null>(null);

interface AIProviderProps {
  children: ReactNode;
  defaultRole?: "admin" | "encoder" | "teacher" | "student";
}

export function AIProvider({ children, defaultRole }: AIProviderProps) {
  const [context, setContext] = useState<AIContext | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [userRole, setUserRole] = useState<"admin" | "encoder" | "teacher" | "student" | null>(defaultRole || null);

  // Auto-detect context based on current page
  const detectContext = (): AIContext => {
    if (typeof window === 'undefined' || !window.location) {
      return { type: 'general' as const, userRole: userRole || undefined };
    }

    const pathname = window.location.pathname;

    if (pathname.includes('/admin/exams') || pathname.includes('/exam/')) {
      return { type: 'exam' as const, userRole: userRole || undefined };
    }
    if (pathname.includes('/admin/questions') || pathname.includes('/questions/')) {
      return { type: 'question' as const, userRole: userRole || undefined };
    }
    if (pathname.includes('/admin/blog') || pathname.includes('/blog/')) {
      return { type: 'blog' as const, userRole: userRole || undefined };
    }
    if (pathname.includes('/admin/dashboard') || pathname.includes('/admin/')) {
      return { type: 'admin' as const, userRole: userRole || undefined };
    }
    if (pathname.includes('/student/')) {
      return { type: 'student' as const, userRole: 'student' };
    }

    return { type: 'general' as const, userRole: userRole || undefined };
  };

  // Update context when route changes
  React.useEffect(() => {
    if (isActive && typeof window !== 'undefined' && window.location) {
      const detectedContext = detectContext();
      if (JSON.stringify(detectedContext) !== JSON.stringify(context)) {
        setContext(detectedContext);
      }
    }
  }, [isActive, userRole]);

  const value: AIContextState = {
    context,
    setContext,
    isActive,
    setIsActive,
    userRole,
    setUserRole
  };

  return (
    <AIContextProviderContext.Provider value={value}>
      {children}
    </AIContextProviderContext.Provider>
  );
}

export function useAI() {
  const context = useContext(AIContextProviderContext);
  if (!context) {
    throw new Error("useAI must be used within an AIProvider");
  }
  return context;
}

// Higher-order component to provide AI context
export function withAIContext<P extends object>(
  Component: React.ComponentType<P>,
  defaultContext?: AIContext
) {
  return function WithAIContextComponent(props: P) {
    return (
      <AIProvider defaultRole={defaultContext?.userRole}>
        <Component {...props} />
      </AIProvider>
    );
  };
}
