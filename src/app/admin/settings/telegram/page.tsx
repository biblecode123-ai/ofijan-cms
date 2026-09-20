"use client";

import { useState, useEffect } from 'react';
import { getBackendApiUrl } from '@/lib/backend-url';

export default function TelegramSettingsPage() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(getBackendApiUrl('/v1/admin/settings'), {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    .then(res => res.json())
    .then(data => {
        setEnabled(data.data.TELEGRAM_DAILY_QUESTIONS_ENABLED === 'true');
        setLoading(false);
    });
  }, []);

  const toggleEnabled = async () => {
    const newState = !enabled;
    await fetch(getBackendApiUrl('/v1/admin/settings'), {
        method: 'PUT',
        headers: { 
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ TELEGRAM_DAILY_QUESTIONS_ENABLED: String(newState) })
    });
    setEnabled(newState);
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Telegram Global Settings</h1>
      <div className="bg-white p-6 rounded-lg shadow">
        <label className="flex items-center gap-4">
          <input 
            type="checkbox" 
            checked={enabled} 
            onChange={toggleEnabled} 
            className="w-5 h-5"
          />
          <span className="font-medium">Enable Daily Telegram Questions</span>
        </label>
        <p className="text-gray-500 mt-2 text-sm">
            Toggling this will globally enable or disable the daily Telegram question automation.
        </p>
      </div>
    </div>
  );
}
