'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Radio, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';

export default function CreateLiveSessionPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: '',
    description: '',
    total_questions: 10,
    question_duration_seconds: 25,
    tiktok_live_username: '',
    allow_guest: true,
    allow_registered: true,
    answer_change_policy: 'latest',
    scoring_correct: 100,
    scoring_wrong: 0,
    scheduled_at: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res: any = await fetchApi('/admin/live/sessions', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const sessionId = res.data?.id || res.id;
      if (sessionId) {
        router.push(`/admin/live/${sessionId}`);
      } else {
        router.push('/admin/live');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to create live session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center gap-4">
        <Link href="/admin/live" className="text-gray-600 hover:text-gray-900 flex items-center gap-1 text-sm font-medium">
          <ArrowLeft className="w-4 h-4" /> Back to Live Sessions
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Radio className="w-6 h-6 text-indigo-600" />
          Create Interactive LIVE Session
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-8 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700">Session Title *</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Ofijan Exit Exam Live Masterclass - Session #1"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Brief description for students and TikTok viewers..."
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">Total Questions</label>
            <input
              type="number"
              min={1}
              max={50}
              value={form.total_questions}
              onChange={(e) => setForm({ ...form, total_questions: parseInt(e.target.value) || 10 })}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Question Duration (Seconds)</label>
            <input
              type="number"
              min={5}
              max={120}
              value={form.question_duration_seconds}
              onChange={(e) => setForm({ ...form, question_duration_seconds: parseInt(e.target.value) || 25 })}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">TikTok LIVE Username (optional)</label>
          <div className="mt-1 flex rounded-md shadow-sm">
            <span className="inline-flex items-center rounded-l-md border border-r-0 border-gray-300 bg-gray-50 px-3 text-gray-500 text-sm">@</span>
            <input
              type="text"
              value={form.tiktok_live_username}
              onChange={(e) => setForm({ ...form, tiktok_live_username: e.target.value })}
              placeholder="ofijan_live"
              className="block w-full rounded-none rounded-r-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">Answer Change Policy</label>
            <select
              value={form.answer_change_policy}
              onChange={(e) => setForm({ ...form, answer_change_policy: e.target.value })}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
            >
              <option value="latest">Latest answer counts before deadline</option>
              <option value="first">First submitted answer remains final</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Scheduled Start Time (optional)</label>
            <input
              type="datetime-local"
              value={form.scheduled_at}
              onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Link
            href="/admin/live"
            className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg text-sm font-medium shadow"
          >
            {loading ? 'Creating...' : 'Create Session'}
          </button>
        </div>
      </form>
    </div>
  );
}
