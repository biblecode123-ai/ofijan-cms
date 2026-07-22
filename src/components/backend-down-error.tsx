"use client";

import React from "react";
import { AlertTriangle, RefreshCw, Server, WifiOff, Settings, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface BackendDownErrorProps {
  onRetry?: () => void;
  onGoHome?: () => void;
  error?: string;
  isDiagnosing?: boolean;
  diagnostics?: {
    canConnect: boolean;
    corsEnabled: boolean;
    authWorking: boolean;
    issues: string[];
  } | null;
}

/**
 * Backend Down Error Component
 * Shows when the API server is unavailable
 */
export function BackendDownError({
  onRetry,
  onGoHome,
  error,
  isDiagnosing = false,
  diagnostics = null,
}: BackendDownErrorProps) {
  const handleRetry = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
    onRetry?.();
  };

  const handleGoHome = () => {
    if (typeof window !== "undefined") {
      window.location.href = "/";
    }
    onGoHome?.();
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50/80">
      <Card className="w-full max-w-xl shadow-xl border-red-200">
        <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-100">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-100 rounded-full">
              <Server className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <CardTitle className="text-red-800 text-xl">
                Backend Server Unavailable
              </CardTitle>
              <p className="text-sm text-red-600 mt-1">
                Unable to connect to the API server
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="border-red-300 bg-red-50">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle className="text-red-800">Error Details</AlertTitle>
              <AlertDescription className="text-red-700 font-mono text-sm break-all">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {/* Common Causes */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <WifiOff className="h-4 w-4" />
              Possible Causes
            </h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="flex items-start gap-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>The backend server is not running (check if Laravel/PHP server is started)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>Database connection failed (MySQL/PostgreSQL may be down)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>Network connectivity issues (firewall or proxy blocking requests)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>Server is restarting or undergoing maintenance</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>Incorrect API URL configuration</span>
              </li>
            </ul>
          </div>

          {/* Diagnostics */}
          {isDiagnosing ? (
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 text-blue-700">
                <Settings className="h-4 w-4 animate-spin" />
                <span className="text-sm font-medium">Running diagnostics...</span>
              </div>
            </div>
          ) : diagnostics ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-gray-700">Diagnostics Results</h3>
              <div className="grid grid-cols-3 gap-2">
                <div className={`p-2 rounded text-center text-xs ${diagnostics.canConnect ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  <div className="font-semibold">Connection</div>
                  <div>{diagnostics.canConnect ? 'OK' : 'Failed'}</div>
                </div>
                <div className={`p-2 rounded text-center text-xs ${diagnostics.corsEnabled ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  <div className="font-semibold">CORS</div>
                  <div>{diagnostics.corsEnabled ? 'OK' : 'Check'}</div>
                </div>
                <div className={`p-2 rounded text-center text-xs ${diagnostics.authWorking ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  <div className="font-semibold">Auth</div>
                  <div>{diagnostics.authWorking ? 'OK' : 'Check'}</div>
                </div>
              </div>
              {diagnostics.issues.length > 0 && (
                <div className="mt-2 p-2 bg-red-50 rounded text-xs text-red-600">
                  <strong>Issues found:</strong>
                  <ul className="list-disc list-inside mt-1">
                    {diagnostics.issues.map((issue, i) => (
                      <li key={i}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null}

          {/* Actions */}
          <div className="space-y-3 pt-4 border-t">
            <Button
              onClick={handleRetry}
              className="w-full bg-red-600 hover:bg-red-700 text-white"
              size="lg"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry Connection
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={handleGoHome}
                variant="outline"
                className="w-full"
              >
                Go to Homepage
              </Button>
              <Button
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.open("/api/v1/health", "_blank");
                  }
                }}
                variant="outline"
                className="w-full"
              >
                Test API
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>

          {/* Help Text */}
          <div className="text-xs text-gray-400 text-center space-y-1">
            <p>If the problem persists, please:</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>Check the server logs for errors</li>
              <li>Verify database connection settings</li>
              <li>Contact your system administrator</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Inline Backend Error for use within pages
 */
export function InlineBackendError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="p-6">
      <Card className="border-red-200 bg-red-50/50">
        <CardContent className="p-6 text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-3 bg-red-100 rounded-full">
              <Server className="h-6 w-6 text-red-600" />
            </div>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-red-800">
              Backend Unavailable
            </h3>
            <p className="text-sm text-red-600 mt-1">
              The server is not responding. Some features may be limited.
            </p>
          </div>
          <Button
            onClick={onRetry}
            variant="outline"
            size="sm"
            className="border-red-300 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Retry
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Mini status indicator for header/toolbar
 */
export function BackendStatusIndicator({ 
  status 
}: { 
  status: "healthy" | "unhealthy" | "checking" | "unknown" 
}) {
  const configs = {
    healthy: { color: "bg-green-500", label: "Connected", icon: null },
    unhealthy: { color: "bg-red-500", label: "Disconnected", icon: WifiOff },
    checking: { color: "bg-yellow-500 animate-pulse", label: "Checking...", icon: null },
    unknown: { color: "bg-gray-400", label: "Unknown", icon: null },
  };

  const config = configs[status];
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-gray-100 text-xs">
      <span className={`w-2 h-2 rounded-full ${config.color}`} />
      <span className="text-gray-600">{config.label}</span>
      {Icon && <Icon className="h-3 w-3 text-gray-500" />}
    </div>
  );
}

export default BackendDownError;
