"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  User, 
  Activity, 
  Clock, 
  Search, 
  Filter, 
  Eye, 
  CheckCircle, 
  AlertCircle,
  History,
  TrendingUp,
  Users,
  Target
} from "lucide-react";
import { studentActivityLogApi, StudentActivityLog } from "@/lib/api";
import { toast } from "sonner";

export default function StudentActivitiesPage() {
  const [activities, setActivities] = useState<StudentActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    examsStarted: 0,
    quizzesCompleted: 0
  });

  const fetchActivities = async () => {
    try {
      setLoading(true);
      const data = await studentActivityLogApi.getAll();
      setActivities(data || []);
      
      // Calculate basic stats for display
      const today = new Date().toISOString().split('T')[0];
      const todayActivities = data?.filter(a => a.created_at.startsWith(today)) || [];
      const examsStarted = data?.filter(a => a.activity_type.toLowerCase().includes('exam_start')) || [];
      const quizzesCompleted = data?.filter(a => a.activity_type.toLowerCase().includes('quiz_submit')) || [];
      
      setStats({
        total: data?.length || 0,
        today: todayActivities.length,
        examsStarted: examsStarted.length,
        quizzesCompleted: quizzesCompleted.length
      });
    } catch (error) {
      console.error("Failed to fetch activities:", error);
      toast.error("Failed to load student activities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, []);

  const columns: Column<StudentActivityLog>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "student",
      header: "Student",
      render: (item: any) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{item.student?.name || "Unknown Student"}</span>
          <span className="text-xs text-slate-500">{item.student?.email || "No email"}</span>
        </div>
      ),
    },
    {
      key: "activity_type",
      header: "Activity Type",
      render: (item: StudentActivityLog) => {
        const type = item.activity_type.toLowerCase();
        let variant: "default" | "secondary" | "success" | "destructive" | "warning" | "info" | "outline" = "outline";
        
        if (type.includes('login')) variant = "info";
        else if (type.includes('submit') || type.includes('complete')) variant = "success";
        else if (type.includes('start')) variant = "warning";
        else if (type.includes('failed')) variant = "destructive";
        
        return (
          <Badge variant={variant} className="capitalize">
            {item.activity_type.replace(/_/g, ' ')}
          </Badge>
        );
      },
    },
    {
      key: "description",
      header: "Description",
      render: (item: StudentActivityLog) => (
        <span className="text-slate-600 text-sm max-w-[300px] inline-block truncate" title={item.description}>
          {item.description}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Time",
      render: (item: StudentActivityLog) => (
        <div className="flex items-center gap-1.5 text-slate-500 text-sm">
          <Clock className="h-3.5 w-3.5" />
          {new Date(item.created_at).toLocaleString()}
        </div>
      ),
    },
  ];

  const actions = [
    {
      label: "View Details",
      icon: Eye,
      onClick: (item: StudentActivityLog) => {
        // Implement view details dialog or navigation
        toast.info(`Details for activity #${item.id}`);
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Student Activities</h1>
        <p className="text-muted-foreground">
          Monitor real-time student participation and platform engagement.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Activities</p>
                <h3 className="text-2xl font-bold mt-1">{stats.total}</h3>
              </div>
              <div className="bg-blue-50 p-2 rounded-lg">
                <History className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Today's Logs</p>
                <h3 className="text-2xl font-bold mt-1">{stats.today}</h3>
              </div>
              <div className="bg-green-50 p-2 rounded-lg">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Exams Started</p>
                <h3 className="text-2xl font-bold mt-1">{stats.examsStarted}</h3>
              </div>
              <div className="bg-orange-50 p-2 rounded-lg">
                <Target className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Quizzes Done</p>
                <h3 className="text-2xl font-bold mt-1">{stats.quizzesCompleted}</h3>
              </div>
              <div className="bg-purple-50 p-2 rounded-lg">
                <CheckCircle className="h-5 w-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <AdminDataTable
        title="Recent Activity Logs"
        description="A detailed list of all actions performed by students on the platform."
        data={activities}
        columns={columns}
        actions={actions}
        loading={loading}
        onSearch={(query) => {
          // Implement search if needed, currently fetching all
          console.log("Searching for:", query);
        }}
        emptyMessage="No activity logs found."
      />
    </div>
  );
}
