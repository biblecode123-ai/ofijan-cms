"use client";

import { useState, useEffect } from 'react';
import { telegramApi } from '@/lib/telegram-api';

export default function TelegramDepartmentsPage() {
  const [departments, setDepartments] = useState<any[]>([]);

  useEffect(() => {
    telegramApi.getDepartments().then(setDepartments);
  }, []);

  const handleTest = async (deptId: string) => {
    const res = await telegramApi.testConnection(deptId);
    alert(res.success ? '✅ Test successful' : '❌ Test failed: ' + res.error);
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Department Telegram Groups</h1>
      <table className="w-full bg-white rounded-lg shadow overflow-hidden">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className="p-3 text-left">Department</th>
            <th className="p-3 text-left">Chat ID</th>
            <th className="p-3 text-left">Status</th>
            <th className="p-3 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {departments.map((d: any) => (
            <tr key={d.id} className="border-b">
              <td className="p-3">{d.department?.name}</td>
              <td className="p-3">{d.chat_id}</td>
              <td className="p-3">{d.enabled ? '✅ Enabled' : '❌ Disabled'}</td>
              <td className="p-3 flex gap-2">
                <button onClick={() => handleTest(d.department_id)} className="text-blue-600">Test</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
