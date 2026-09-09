import React from 'react';
import { examApi, categoryApi, type Exam, type ExamCategory, type Department } from "@/lib/api";
import { AdminDataTable } from "@/components/admin/admin-data-table";

// This is a Server Component, so we fetch data directly
async function getExamsData() {
  // Assuming these are reachable on the server
  const [exams, categories] = await Promise.all([
    examApi.getAll(),
    categoryApi.getAll(),
  ]);
  return { exams, categories };
}

export default async function AdminExamsPage() {
  const { exams, categories } = await getExamsData();

  // For the server component, we render the initial state.
  // Interactivity (Edit, Delete, Create) will be handled by smaller "Client Components".
  
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Exams Management</h1>
      <AdminDataTable
        title="Exams Management"
        columns={[]} // Re-use columns from previous implementation
        data={exams}
        // ... other props
      />
    </div>
  );
}
