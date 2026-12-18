'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Radio, Users, CheckCircle, Clock, Trophy, ArrowRight, ShieldAlert } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export default function StudentLiveQuizPage() {
  const params = useParams();
  const id = params?.id;
  const [session, setSession] = useState<any>(null);
  const [participant, setParticipant] = useState<any>(null);
  const [guestToken, setGuestToken] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [joined, setJoined] = useState(false);
  const [currentState, setCurrentState] = useState<any>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Load session info on mount
  useEffect(() => {
    if (id) {
      loadSession();
    }
  }, [id]);

  // Poll participant state if joined
  useEffect(() => {
    let timer: any;
    if (joined && guestToken) {
      pollState();
      timer = setInterval(pollState, 2000);
    }
    return () => clearInterval(timer);
  }, [joined, guestToken]);

  const loadSession = async () => {
    try {
      setLoading(true);
      const res: any = await fetchApi(`/standalone-quiz/live/sessions/${id}`);
      setSession(res.data?.data || res.data);
    } catch (err) {
      console.error('Failed to load session:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    try {
      setLoading(true);
      const res: any = await fetchApi(`/standalone-quiz/live/sessions/${id}/join`, {
        method: 'POST',
        body: JSON.stringify({ display_name: displayName }),
      });
      const data = res.data?.data || res.data;
      setParticipant(data.participant);
      if (data.guest_token) {
        setGuestToken(data.guest_token);
        localStorage.setItem(`live_guest_token_${id}`, data.guest_token);
      }
      setJoined(true);
    } catch (err: any) {
      alert(err.message || 'Failed to join session.');
    } finally {
      setLoading(false);
    }
  };

  const pollState = async () => {
    try {
      const token = guestToken || localStorage.getItem(`live_guest_token_${id}`);
      if (!token) return;
      const res: any = await fetchApi(`/standalone-quiz/live/participant/${token}/state`);
      const data = res.data?.data || res.data;
      setCurrentState(data);
      if (data.session) setSession(data.session);
      if (data.participant) setParticipant(data.participant);
      if (data.my_answer) {
        setSelectedOption(data.my_answer.selected_option);
      } else {
        setSelectedOption(null);
        setSubmitResult(null);
      }
    } catch (err) {
      console.error('Failed to sync participant state:', err);
    }
  };

  const submitAnswer = async (option: string) => {
    const token = guestToken || localStorage.getItem(`live_guest_token_${id}`);
    if (!token || submitting) return;
    setSelectedOption(option);
    try {
      setSubmitting(true);
      const res: any = await fetchApi(`/standalone-quiz/live/participant/${token}/answers`, {
        method: 'POST',
        body: JSON.stringify({ selected_option: option }),
      });
      setSubmitResult(res.data || res);
    } catch (err: any) {
      alert(err.message || 'Failed to submit answer.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !session) {
    return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">Loading Live Quiz...</div>;
  }

  // Joining screen
  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 text-white flex items-center justify-center p-6">
        <div className="bg-white/10 border border-white/10 rounded-3xl p-8 max-w-md w-full backdrop-blur space-y-6 shadow-2xl">
          <div className="text-center space-y-2">
            <Radio className="w-12 h-12 text-indigo-400 mx-auto animate-pulse" />
            <h1 className="text-2xl font-bold">{session?.title || 'Ofijan Live Quiz'}</h1>
            <p className="text-sm text-gray-300">Enter your display name to join the live competition!</p>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1">Display Name</label>
              <input
                type="text"
                required
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Alex Student"
                className="w-full bg-white/5 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg transition"
            >
              Join Live Battle <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  const q = currentState?.current_question;
  const leaderboard = currentState?.leaderboard || [];

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 md:p-8">
      {/* Header */}
      <div className="max-w-4xl mx-auto w-full flex justify-between items-center bg-white/5 border border-white/10 rounded-2xl px-6 py-4 backdrop-blur">
        <div>
          <h2 className="text-sm md:text-base font-bold text-indigo-400">{session?.title}</h2>
          <p className="text-xs text-gray-400">Player: <span className="text-white font-semibold">{participant?.display_name}</span></p>
        </div>
        <div className="text-right">
          <div className="text-lg font-extrabold text-amber-400">{participant?.total_score || 0} pts</div>
          <div className="text-xs text-gray-400">Correct: {participant?.correct_answers_count || 0}</div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto w-full my-auto py-6 space-y-6">
        {session?.status === 'registration_open' && (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-12 text-center backdrop-blur space-y-4">
            <Radio className="w-16 h-16 text-indigo-400 mx-auto animate-pulse" />
            <h2 className="text-2xl font-bold">Waiting for Host to Start...</h2>
            <p className="text-gray-400 text-sm">You are successfully connected. Watch the TikTok broadcast and get ready!</p>
          </div>
        )}

        {session?.status === 'question_open' && q && (
          <div className="space-y-6">
            <div className="bg-white/10 border border-white/10 rounded-3xl p-6 md:p-8 backdrop-blur shadow-2xl space-y-6">
              <div className="flex justify-between items-center text-xs font-semibold text-indigo-300 uppercase tracking-wider">
                <span>Question #{q.order_index}</span>
                <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-amber-400" /> Active Battle</span>
              </div>

              <h2 className="text-xl md:text-2xl font-bold text-white leading-relaxed">{q.question_text}</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {q.options?.map((opt: any) => {
                  const isSelected = selectedOption === opt.key;
                  return (
                    <button
                      key={opt.key}
                      onClick={() => submitAnswer(opt.key)}
                      className={`p-5 rounded-2xl border text-left font-bold text-base flex items-center gap-4 transition shadow-md ${
                        isSelected
                          ? 'bg-indigo-600 border-indigo-400 text-white shadow-indigo-500/30'
                          : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-200'
                      }`}
                    >
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-lg ${
                        isSelected ? 'bg-white text-indigo-900' : 'bg-white/10 text-indigo-400'
                      }`}>
                        {opt.key}
                      </span>
                      <span className="flex-1">{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {submitResult && (
                <div className="text-center text-sm font-semibold text-green-400 pt-2">
                  ✓ Answer recorded successfully!
                </div>
              )}
            </div>
          </div>
        )}

        {(session?.status === 'question_locked' || session?.status === 'answer_revealed' || session?.status === 'leaderboard') && (
          <div className="bg-white/10 border border-white/10 rounded-3xl p-8 backdrop-blur text-center space-y-6 shadow-2xl">
            <h2 className="text-2xl font-bold">
              {session?.status === 'question_locked' ? 'Question Locked — Waiting for Reveal...' :
               session?.status === 'answer_revealed' ? 'Answer Revealed!' : 'Leaderboard Standings'}
            </h2>

            <div className="space-y-3 max-w-md mx-auto text-left">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300 text-center">Top Leaderboard</h3>
              {leaderboard.map((lb: any, idx: number) => (
                <div key={lb.id} className={`flex justify-between items-center p-3 rounded-xl border ${
                  lb.id === participant?.id ? 'bg-indigo-600/30 border-indigo-500' : 'bg-white/5 border-white/10'
                }`}>
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      idx === 0 ? 'bg-amber-500 text-black' : idx === 1 ? 'bg-slate-300 text-black' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-white/10 text-gray-300'
                    }`}>
                      {idx + 1}
                    </span>
                    <span className="font-semibold">{lb.display_name}</span>
                    <span className="text-[10px] text-gray-400 uppercase">({lb.participation_source})</span>
                  </div>
                  <span className="font-bold text-amber-400">{lb.total_score} pts</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {session?.status === 'completed' && (
          <div className="bg-white/10 border border-white/10 rounded-3xl p-12 text-center backdrop-blur space-y-6">
            <Trophy className="w-16 h-16 text-amber-400 mx-auto" />
            <h2 className="text-3xl font-extrabold">Competition Completed!</h2>
            <p className="text-gray-300">You scored <span className="text-amber-400 font-bold">{participant?.total_score || 0} points</span> with {participant?.correct_answers_count || 0} correct answers.</p>
          </div>
        )}
      </div>

      {/* Footer status */}
      <div className="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-2">
        Ofijan Interactive LIVE • Powered by Ofijan Backend
      </div>
    </div>
  );
}
