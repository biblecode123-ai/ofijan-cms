import React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Shield, XCircle, Clock } from 'lucide-react';

interface SecureErrorProps {
  error: string;
  type: 'encryption' | 'authentication' | 'integrity' | 'token';
  onRetry?: () => void;
  onDismiss?: () => void;
}

export default function SecureErrorHandler({ error, type, onRetry, onDismiss }: SecureErrorProps) {
  const getErrorIcon = () => {
    switch (type) {
      case 'encryption':
        return <Shield className="h-4 w-4" />;
      case 'authentication':
        return <XCircle className="h-4 w-4" />;
      case 'integrity':
        return <AlertTriangle className="h-4 w-4" />;
      case 'token':
        return <Clock className="h-4 w-4" />;
      default:
        return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getErrorMessage = () => {
    switch (type) {
      case 'encryption':
        return 'Data encryption/decryption failed. The exam content could not be processed securely.';
      case 'authentication':
        return 'Authentication failed. Invalid credentials or access denied.';
      case 'integrity':
        return 'Data integrity check failed. The exam may have been tampered with.';
      case 'token':
        return 'Access token expired or invalid. Please restart the exam.';
      default:
        return 'An unknown error occurred while processing the secure exam.';
    }
  };

  const getErrorTitle = () => {
    switch (type) {
      case 'encryption':
        return '🔐 Encryption Error';
      case 'authentication':
        return '🔒 Authentication Failed';
      case 'integrity':
        return '⚠️ Integrity Check Failed';
      case 'token':
        return '⏰ Session Expired';
      default:
        return '❌ Secure Exam Error';
    }
  };

  return (
    <Alert className="mb-4">
      <AlertTitle className="flex items-center gap-2">
        {getErrorIcon()}
        {getErrorTitle()}
      </AlertTitle>
      <AlertDescription>
        <p className="mb-2">{getErrorMessage()}</p>
        <p className="text-sm text-gray-600 mb-4">
          <strong>Error Details:</strong> {error}
        </p>
        <div className="flex gap-2 mt-4">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              Try Again
            </Button>
          )}
          {onDismiss && (
            <Button variant="ghost" onClick={onDismiss}>
              Dismiss
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
