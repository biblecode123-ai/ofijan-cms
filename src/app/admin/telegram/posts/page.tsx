"use client";

import { useState, useEffect } from 'react';
import { telegramApi } from '@/lib/telegram-api';

export default function TelegramPostsPage() {
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    telegramApi.getPosts().then(data => setPosts(data.data || []));
  }, []);

  const handleRetry = async (postId: string) => {
    await telegramApi.retryPost(postId);
    alert('Retry request sent');
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Telegram Daily Posts</h1>
      <table className="w-full bg-white rounded-lg shadow overflow-hidden">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className="p-3 text-left">Department</th>
            <th className="p-3 text-left">Date</th>
            <th className="p-3 text-left">Status</th>
            <th className="p-3 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((p: any) => (
            <tr key={p.id} className="border-b">
              <td className="p-3">{p.department?.name}</td>
              <td className="p-3">{new Date(p.scheduled_for).toLocaleDateString()}</td>
              <td className="p-3">{p.status}</td>
              <td className="p-3">
                {p.status === 'failed' && (
                  <button onClick={() => handleRetry(p.id)} className="text-orange-600">Retry</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
