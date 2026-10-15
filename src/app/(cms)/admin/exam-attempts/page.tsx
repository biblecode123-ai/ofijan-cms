"use client";

import React, { useEffect, useState } from "react";
import { examAttemptApi, examApi, userApi, type ExamAttempt } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Search, 
  Filter, 
  Download, 
  Eye,
  Calendar,
  Clock,
  User,
  FileText,
  TrendingUp,
  Shield
} from "lucide-react";
import SecurityEventViewer from "@/components/admin/security-event-viewer";

export default function ExamAttemptsPage() {
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedAttemptId, setSelectedAttemptId] = useState<number | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [attemptsData, examsData, usersData] = await Promise.all([
        examAttemptApi.getAll().catch((err) => {
          console.error("Failed to fetch exam attempts:", err);
          if (err?.message?.includes('student')) {
            setError("Backend error: The ExamAttempt model is missing the 'student' relationship. Please check the backend Laravel code.");
          }
          return [];
        }),
        examApi.getAllNoPagination().catch((err) => {
          console.error("Failed to fetch exams:", err);
          return [];
        }),
        userApi.getAllNoPagination().catch((err) => {
          console.error("Failed to fetch users:", err);
          return [];
        }),
      ]);

      setAttempts(Array.isArray(attemptsData) ? attemptsData : []);
      setExams(Array.isArray(examsData) ? examsData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (err: any) {
      console.error("Failed to fetch exam attempts:", err);
      setError(err?.message || "Failed to load exam attempts. Please try again.");
      setAttempts([]);
    } finally {
      setLoading(false);
    }
  };

  const getExamTitle = (examId: number) => {
    const exam = exams.find(e => e.id === examId);
    return exam?.exam_title || `Exam #${examId}`;
  };

  const getUserName = (studentId: number) => {
    const user = users.find(u => u.id === studentId);
    return user?.name || user?.email || `Student #${studentId}`;
  };

  const filteredAttempts = attempts.filter(attempt => {
    const matchesSearch = !searchQuery || 
      getExamTitle(attempt.exam_id).toLowerCase().includes(searchQuery.toLowerCase()) ||
      getUserName(attempt.student_id).toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || attempt.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const completedAttempts = attempts.filter(a => a.status === "submitted").length;
  const ongoingAttempts = attempts.filter(a => a.status === "ongoing").length;
  const abandonedAttempts = attempts.filter(a => a.status === "abandoned").length;

  const columns: Column<ExamAttempt>[] = [
    {
      key: "id",
      header: "ID",
      render: (a) => <span className="text-slate-500">#{a.id}</span>,
    },
    {
      key: "actions",
      header: "",
      render: (a) => (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-slate-500 hover:text-red-600"
          onClick={() => setSelectedAttemptId(a.id)}
        >
          <Shield className="h-3.5 w-3.5 mr-1" />
          Events
        </Button>
      ),
    },
    {
      key: "exam_id",
      header: "Exam",
      render: (a) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-400" />
          <span className="font-medium text-slate-900">{getExamTitle(a.exam_id)}</span>
        </div>
      ),
    },
    {
      key: "student_id",
      header: "Student",
      render: (a) => (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-slate-400" />
          <span className="text-slate-700">{getUserName(a.student_id)}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => {
        const statusColors: Record<string, string> = {
          ongoing: "bg-blue-100 text-blue-700",
          submitted: "bg-green-100 text-green-700",
          abandoned: "bg-red-100 text-red-700",
        };
        const statusLabels: Record<string, string> = {
          ongoing: "In Progress",
          submitted: "Completed",
          abandoned: "Abandoned",
        };
        return (
          <Badge className={statusColors[a.status] || "bg-slate-100 text-slate-600"}>
            {statusLabels[a.status] || a.status}
          </Badge>
        );
      },
    },
    {
      key: "score",
      header: "Score",
      render: (a) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {a.score !== undefined ? `${a.score}%` : "-"}
        </div>
      ),
    },
    {
      key: "started_at",
      header: "Started",
      render: (a) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          <Calendar className="h-4 w-4" />
          {new Date(a.started_at).toLocaleDateString()}
        </div>
      ),
    },
    {
      key: "submitted_at",
      header: "Submitted",
      render: (a) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {a.submitted_at ? (
            <>
              <Clock className="h-4 w-4" />
              {new Date(a.submitted_at).toLocaleDateString()}
            </>
          ) : "-"}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Attempts</h1>
          <p className="text-slate-500">View and manage all exam attempts</p>
        </div>
        <Button onClick={fetchData} variant="outline">
          <TrendingUp className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Attempts</p>
              <p className="text-2xl font-bold text-slate-900">{attempts.length}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </Card>
        <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Completed</p>
              <p className="text-2xl font-bold text-green-600">{completedAttempts}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
          </div>
        </Card>
        <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="text-2xl font-bold text-blue-600">{ongoingAttempts}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Clock className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </Card>
        <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Abandoned</p>
              <p className="text-2xl font-bold text-red-600">{abandonedAttempts}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-red-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="rounded-xl border-0 shadow-sm bg-white p-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by exam title or student name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="ongoing">In Progress</option>
            <option value="submitted">Completed</option>
            <option value="abandoned">Abandoned</option>
          </select>
        </div>
      </Card>

      {/* Attempts Table */}
      <AdminDataTable
        title="Exam Attempts"
        description="All exam attempts with student and exam details"
        columns={columns}
        data={filteredAttempts}
        loading={loading}
        error={error}
        onSearch={(query) => setSearchQuery(query)}
        searchPlaceholder="Search attempts..."
      />

      {/* Security Event Viewer */}
      <SecurityEventViewer
        attemptId={selectedAttemptId}
        open={selectedAttemptId !== null}
        onClose={() => setSelectedAttemptId(null)}
      />
    </div>
  );
}
