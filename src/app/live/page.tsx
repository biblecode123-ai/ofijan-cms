'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Radio, Users, Play, Clock, Sparkles } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function LiveSessionsDirectoryPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res: any = await fetchApi('/standalone-quiz/live/sessions');
      setSessions(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to load live sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 text-white p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/30 px-4 py-1.5 rounded-full text-indigo-300 text-sm font-medium">
            <Radio className="w-4 h-4 text-indigo-400 animate-pulse" />
            Ofijan Interactive LIVE Competitions
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
            Join Live Quiz Competitions
          </h1>
          <p className="text-gray-300 max-w-2xl mx-auto text-sm md:text-base">
            Participate in real-time quiz battles alongside TikTok LIVE viewers. Answer questions, climb the shared leaderboard, and test your knowledge!
          </p>
        </div>

        {loading ? (
          <div className="text-center py-20 text-indigo-300">Loading live sessions...</div>
        ) : sessions.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center backdrop-blur">
            <Radio className="w-12 h-12 text-indigo-400 mx-auto mb-3 opacity-50" />
            <h3 className="text-xl font-semibold">No Live Sessions Active Right Now</h3>
            <p className="text-gray-400 text-sm mt-1">Check back soon for upcoming TikTok LIVE & Ofijan broadcasts!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sessions.map((session) => (
              <div key={session.id} className="bg-white/10 border border-white/10 rounded-2xl p-6 backdrop-blur flex flex-col justify-between shadow-xl hover:border-indigo-500/50 transition">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${
                      ['question_open', 'registration_open'].includes(session.status) ? 'bg-green-500/20 text-green-300 border border-green-500/30 animate-pulse' :
                      session.status === 'completed' ? 'bg-gray-500/20 text-gray-400' :
                      'bg-indigo-500/20 text-indigo-300'
                    }`}>
                      {session.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {session.total_questions} Qs
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white">{session.title}</h3>
                  <p className="text-sm text-gray-300 line-clamp-2">{session.description || 'Live educational competition session.'}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-indigo-300">
                    {session.tiktok_live_username ? `@${session.tiktok_live_username}` : 'Ofijan LIVE'}
                  </span>
                  <Link
                    href={`/live/${session.id}`}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 shadow transition"
                  >
                    <Play className="w-4 h-4" /> Join Live
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
