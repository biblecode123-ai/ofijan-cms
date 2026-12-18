'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Play, Plus, Radio, Users, CheckCircle, Clock, Trash2, BarChart2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function AdminLiveSessionsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res: any = await fetchApi('/admin/live/sessions');
      setSessions(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to load live sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (id: number) => {
    if (!confirm('Are you sure you want to delete this live session?')) return;
    try {
      await fetchApi(`/admin/live/sessions/${id}`, { method: 'DELETE' });
      fetchSessions();
    } catch (err) {
      alert('Failed to delete session');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Radio className="w-7 h-7 text-indigo-600 animate-pulse" />
            Ofijan Interactive LIVE Sessions
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Manage real-time live quiz competitions for TikTok LIVE and Website participants.
          </p>
        </div>
        <Link
          href="/admin/live/create"
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 shadow"
        >
          <Plus className="w-5 h-5" />
          Create Live Session
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading live sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <Radio className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-800">No Live Sessions Found</h3>
          <p className="text-gray-500 text-sm mt-1 mb-4">Create your first Ofijan LIVE competition session.</p>
          <Link
            href="/admin/live/create"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Create Session
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">TikTok User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scheduled At</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sessions.map((session) => (
                <tr key={session.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-semibold text-gray-900">{session.title}</div>
                    <div className="text-xs text-gray-500">{session.total_questions} questions • {session.question_duration_seconds}s per question</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      session.status === 'question_open' ? 'bg-green-100 text-green-800 animate-pulse' :
                      session.status === 'completed' ? 'bg-gray-100 text-gray-800' :
                      session.status === 'ready' ? 'bg-blue-100 text-blue-800' :
                      'bg-yellow-100 text-yellow-850'
                    }`}>
                      {session.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {session.tiktok_live_username ? `@${session.tiktok_live_username}` : 'Not Linked'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {session.scheduled_at ? new Date(session.scheduled_at).toLocaleString() : 'Immediate'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                    <Link
                      href={`/admin/live/${session.id}`}
                      className="text-indigo-600 hover:text-indigo-900 inline-flex items-center gap-1 font-semibold"
                    >
                      <Play className="w-4 h-4" /> Control
                    </Link>
                    <button
                      onClick={() => deleteSession(session.id)}
                      className="text-red-600 hover:text-red-900 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
