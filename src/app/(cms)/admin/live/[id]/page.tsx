'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Radio, Play, Pause, Square, SkipForward, Eye, Award, Users, ArrowLeft, RefreshCw, Copy, ExternalLink, BarChart3, CheckCircle } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function AdminLiveControlPage() {
  const params = useParams();
  const id = params?.id;
  const [session, setSession] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (id) {
      loadSession();
      loadAnalytics();
      const interval = setInterval(() => {
        loadSession(true);
        loadAnalytics();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [id]);

  const loadSession = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res: any = await fetchApi(`/admin/live/sessions/${id}`);
      setSession(res.data?.data || res.data);
    } catch (err) {
      console.error('Failed to load session:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      const res: any = await fetchApi(`/admin/live/sessions/${id}/analytics`);
      setAnalytics(res.data?.data || res.data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    }
  };

  const performAction = async (endpoint: string) => {
    try {
      setActionLoading(true);
      await fetchApi(`/admin/live/sessions/${id}/${endpoint}`, { method: 'POST' });
      await loadSession();
      await loadAnalytics();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !session) {
    return <div className="p-12 text-center text-gray-500">Loading session control panel...</div>;
  }

  if (!session) {
    return <div className="p-12 text-center text-red-500">Session not found.</div>;
  }

  const activeToken = session.overlay_tokens?.[0]?.token || '';
  const overlayUrl = typeof window !== 'undefined' ? `${window.location.origin}/live/overlay/${activeToken}` : '';

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/live" className="text-gray-600 hover:text-gray-900 flex items-center gap-1 text-sm font-medium">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Radio className="w-6 h-6 text-indigo-600 animate-pulse" />
              {session.title}
            </h1>
            <p className="text-xs text-gray-500">Status: <span className="font-semibold uppercase text-indigo-600">{session.status.replace('_', ' ')}</span> • Current Question Index: {session.current_question_index} / {session.total_questions}</p>
          </div>
        </div>
        {activeToken && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(overlayUrl);
                alert('OBS Overlay URL copied to clipboard!');
              }}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" /> Copy OBS Overlay URL
            </button>
            <a
              href={`/live/overlay/${activeToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" /> Open Overlay
            </a>
          </div>
        )}
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl shadow border">
          <div className="flex items-center justify-between text-gray-500 text-sm font-medium">
            <span>Total Participants</span>
            <Users className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 mt-2">{analytics?.total_participants || 0}</div>
          <div className="text-xs text-gray-500 mt-1">Website: {analytics?.website_participants || 0} | TikTok: {analytics?.tiktok_participants || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow border">
          <div className="flex items-center justify-between text-gray-500 text-sm font-medium">
            <span>Accepted Answers</span>
            <CheckCircle className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 mt-2">{analytics?.accepted_answer_events || 0}</div>
          <div className="text-xs text-gray-500 mt-1">Rejected/Duplicates: {analytics?.rejected_answer_events || 0}</div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow border">
          <div className="flex items-center justify-between text-gray-500 text-sm font-medium">
            <span>Question Timer</span>
            <Radio className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 mt-2">{session.question_duration_seconds}s</div>
          <div className="text-xs text-gray-500 mt-1">Policy: {session.answer_change_policy}</div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow border">
          <div className="flex items-center justify-between text-gray-500 text-sm font-medium">
            <span>TikTok Connector</span>
            <span className={`w-3 h-3 rounded-full ${session.connector?.status === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`} />
          </div>
          <div className="text-lg font-bold text-gray-900 mt-2 capitalize">{session.connector?.status || 'Disconnected'}</div>
          <div className="text-xs text-gray-500 mt-1">@{session.tiktok_live_username || 'Not configured'}</div>
        </div>
      </div>

      {/* Host Controls */}
      <div className="bg-white p-6 rounded-xl shadow border space-y-4">
        <h2 className="text-lg font-bold text-gray-900">Host Live Controls</h2>
        <div className="flex flex-wrap gap-3">
          {session.status === 'draft' && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('prepare')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> 1. Prepare Question Snapshots
            </button>
          )}

          {(session.status === 'ready' || session.status === 'draft') && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('start')}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <Play className="w-4 h-4" /> Start Session & Open Registration
            </button>
          )}

          {(session.status === 'registration_open' || session.status === 'leaderboard' || session.status === 'answer_revealed' || session.status === 'question_locked') && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('next')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <SkipForward className="w-4 h-4" /> Open Next Question ({session.current_question_index + 1}/{session.total_questions})
            </button>
          )}

          {session.status === 'question_open' && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('close')}
              className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <Square className="w-4 h-4" /> Close Question Early
            </button>
          )}

          {session.status === 'question_locked' && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('reveal')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <Eye className="w-4 h-4" /> Reveal Correct Answer
            </button>
          )}

          {session.status === 'answer_revealed' && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('leaderboard')}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2"
            >
              <Award className="w-4 h-4" /> Show Leaderboard
            </button>
          )}

          {session.status !== 'completed' && (
            <button
              disabled={actionLoading}
              onClick={() => performAction('end')}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-lg font-medium shadow flex items-center gap-2 ml-auto"
            >
              <Square className="w-4 h-4" /> End Session
            </button>
          )}
        </div>
      </div>

      {/* Question Snapshots Preview */}
      <div className="bg-white p-6 rounded-xl shadow border space-y-4">
        <h2 className="text-lg font-bold text-gray-900">Question Snapshots</h2>
        <div className="space-y-3">
          {session.question_snapshots?.map((q: any, idx: number) => (
            <div
              key={q.id}
              className={`p-4 rounded-lg border ${
                session.current_question_index === q.order_index ? 'border-indigo-500 bg-indigo-50/50' : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-semibold text-indigo-600">Question #{q.order_index}</span>
                {q.correct_option && <span className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded">Answer: {q.correct_option}</span>}
              </div>
              <p className="text-sm font-medium text-gray-900">{q.question_text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
