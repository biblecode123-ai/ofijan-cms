'use client'

import { useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { AlertCircle, RefreshCw, Home } from 'lucide-react'
import Link from 'next/link'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error('[RootError]', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="text-center space-y-6 max-w-lg w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex justify-center">
          <div className="p-3 bg-red-100 rounded-full">
            <AlertCircle className="h-10 w-10 text-red-600" />
          </div>
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">Application Error</h1>
          <div className="bg-red-50 border border-red-100 rounded-lg p-4 my-4">
            <p className="text-xs font-mono text-red-700 text-left break-all whitespace-pre-wrap">
              {error.message || "Unknown Error"}
              {error.stack && `\n\nStack:\n${error.stack.split('\n').slice(0, 3).join('\n')}`}
            </p>
          </div>
          <p className="text-slate-500">
            An unexpected error occurred. We have been notified and are working on it.
          </p>
          {error.digest && (
            <p className="text-xs font-mono text-slate-400">Error ID: {error.digest}</p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
          <Button 
            onClick={() => reset()}
            className="bg-primary hover:bg-primary/90"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              Go to Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
