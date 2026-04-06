import React from 'react';
import { cn } from '@/lib/utils';

interface SecurityIndicatorProps {
  level: 'high' | 'medium' | 'low';
  message: string;
  className?: string;
}

export default function SecurityIndicator({ level, message, className }: SecurityIndicatorProps) {
  const colors = {
    high: 'bg-red-100 text-red-800 border-red-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    low: 'bg-green-100 text-green-800 border-green-200',
  };

  const icons = {
    high: '🔐',
    medium: '🔒',
    low: '🔓',
  };

  return (
    <div className={cn('inline-flex items-center gap-2 px-3 py-1 rounded-full border', colors[level], className)}>
      <span className="text-lg">{icons[level]}</span>
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}
