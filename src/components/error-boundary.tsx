"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RefreshCw, Home, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  resetOnPropsChange?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorCount: number;
}

/**
 * Error Boundary Component
 * Catches JavaScript errors anywhere in the child component tree
 * and displays a fallback UI instead of crashing the app
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, errorCount: 0 };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null, errorCount: 0 };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ErrorBoundary] Caught error:", error);
    console.error("[ErrorBoundary] Component stack:", errorInfo.componentStack);
    
    this.setState(prev => ({
      error,
      errorInfo,
      errorCount: prev.errorCount + 1,
    }));

    // Call optional error handler
    this.props.onError?.(error, errorInfo);

    // Send to error tracking service in production
    if (process.env.NODE_ENV === "production") {
      // Example: Sentry.captureException(error, { extra: errorInfo });
      console.error("[ErrorBoundary] Production error logged:", {
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
      });
    }
  }

  componentDidUpdate(prevProps: Props) {
    // Reset error state if props change (optional)
    if (this.props.resetOnPropsChange && this.state.hasError && prevProps !== this.props) {
      this.setState({ hasError: false, error: null, errorInfo: null });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  handleGoHome = () => {
    if (typeof window !== "undefined") {
      window.location.href = "/";
    }
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback if provided
      if (this.props.fallback) {
        return <>{this.props.fallback}</>;
      }

      // Default error UI
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
          <Card className="w-full max-w-lg shadow-lg">
            <CardHeader className="bg-red-50 border-b border-red-100">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-full">
                  <AlertCircle className="h-6 w-6 text-red-600" />
                </div>
                <CardTitle className="text-red-800">Something Went Wrong</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <p className="text-gray-600">
                The dashboard encountered an error and couldn&apos;t load properly.
              </p>
              
              {this.state.error && (
                <div className="bg-gray-100 rounded-lg p-4 overflow-auto max-h-40">
                  <div className="flex items-center gap-2 text-red-600 mb-2">
                    <Bug className="h-4 w-4" />
                    <span className="font-mono text-sm font-medium">Error Details</span>
                  </div>
                  <p className="font-mono text-sm text-gray-700 break-all">
                    {this.state.error.message}
                  </p>
                  {this.state.errorCount > 1 && (
                    <p className="text-xs text-red-500 mt-2">
                      This error has occurred {this.state.errorCount} times
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-sm text-gray-500">Try these options to fix the issue:</p>
                <div className="flex flex-col gap-2">
                  <Button 
                    onClick={this.handleRetry}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                  <Button 
                    onClick={this.handleReload}
                    variant="outline"
                    className="w-full"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Reload Page
                  </Button>
                  <Button 
                    onClick={this.handleGoHome}
                    variant="ghost"
                    className="w-full"
                  >
                    <Home className="h-4 w-4 mr-2" />
                    Go to Homepage
                  </Button>
                </div>
              </div>

              <div className="text-xs text-gray-400 text-center pt-4 border-t">
                If this problem persists, please contact support
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Dashboard-specific Error Boundary with admin context
 */
export class DashboardErrorBoundary extends Component<
  { children: ReactNode; onRetry?: () => void },
  State
> {
  constructor(props: { children: ReactNode; onRetry?: () => void }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, errorCount: 0 };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null, errorCount: 0 };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[DashboardErrorBoundary] Error:", error, errorInfo);
    this.setState(prev => ({
      error,
      errorInfo,
      errorCount: prev.errorCount + 1,
    }));
  }

  handleRetry = () => {
    this.props.onRetry?.();
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8">
          <Card className="border-red-200 bg-red-50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <CardTitle className="text-red-800 text-lg">
                  Dashboard Error
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-red-700">
                {this.state.error?.message || "An unexpected error occurred while loading the dashboard."}
              </p>
              <div className="flex gap-2">
                <Button 
                  onClick={this.handleRetry}
                  size="sm"
                  className="bg-red-600 hover:bg-red-700"
                >
                  <RefreshCw className="h-4 w-4 mr-1" />
                  Retry
                </Button>
                <Button 
                  onClick={this.handleReload}
                  variant="outline"
                  size="sm"
                >
                  Reload Page
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Hook to create an error boundary state for functional components
 */
export function useErrorBoundary() {
  const [error, setError] = React.useState<Error | null>(null);

  const resetError = () => setError(null);

  const ErrorBoundaryWrapper = ({ children }: { children: ReactNode }) => (
    <ErrorBoundary
      fallback={
        error ? (
          <div className="p-4 bg-red-50 rounded-lg">
            <p className="text-red-600">{error.message}</p>
            <button 
              onClick={resetError}
              className="mt-2 px-3 py-1 bg-red-600 text-white rounded"
            >
              Retry
            </button>
          </div>
        ) : null
      }
    >
      {children}
    </ErrorBoundary>
  );

  return { error, setError, resetError, ErrorBoundaryWrapper };
}
