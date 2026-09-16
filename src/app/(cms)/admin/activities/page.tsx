"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AdminDataTable, Column, PaginationInfo } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Target,
  Calendar as CalendarIcon,
  RotateCw
} from "lucide-react";
import { userActivityLogApi, UserActivityLog, adminApi } from "@/lib/api";
import { toast } from "sonner";

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<UserActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("all");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1
  });

  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    examsStarted: 0,
    quizzesCompleted: 0
  });

  const fetchStats = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const [allActivities, todayActivities, dashboardData] = await Promise.all([
        userActivityLogApi.getAll({ limit: 1 }).catch(() => null),
        userActivityLogApi.getAll({ start: today, end: today, limit: 1 }).catch(() => null),
        adminApi.getDashboard().catch(() => null)
      ]);

      const totalActivities = allActivities?.meta?.total || (Array.isArray(allActivities) ? allActivities.length : 0);
      const todayLogs = todayActivities?.meta?.total || (Array.isArray(todayActivities) ? todayActivities.length : 0);

      let examsStarted = dashboardData?.total_exam_attempts || 0;
      let quizzesCompleted = dashboardData?.completed_attempts || 0;

      if (examsStarted === 0 || quizzesCompleted === 0) {
         try {
           const [startReq, completeReq] = await Promise.all([
             userActivityLogApi.getAll({ type: 'exam_start', limit: 1 }).catch(() => null),
             userActivityLogApi.getAll({ type: 'exam_complete', limit: 1 }).catch(() => null)
           ]);
           if (examsStarted === 0) examsStarted = startReq?.meta?.total || (Array.isArray(startReq) ? startReq.length : 0);
           if (quizzesCompleted === 0) quizzesCompleted = completeReq?.meta?.total || (Array.isArray(completeReq) ? completeReq.length : 0);
         } catch (e) {
           console.error("Failed additional active stats fetch", e);
         }
      }

      setStats({
        total: totalActivities,
        today: todayLogs,
        examsStarted: examsStarted,
        quizzesCompleted: quizzesCompleted
      });
      
    } catch (error) {
      console.error("Failed to fetch stats:", error);
      toast.error((error as Error)?.message || "Failed to fetch activity statistics from endpoints.");
    }
  };

  const handleRefresh = async () => {
    const refreshToast = toast.loading("Refreshing activities...");
    try {
      await Promise.all([fetchStats(), fetchActivities(1)]);
      toast.success("Activities updated", { id: refreshToast });
    } catch (error) {
      toast.error("Failed to refresh", { id: refreshToast });
    }
  };

  const fetchActivities = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      
      let start = "";
      let end = "";
      
      if (selectedDate) {
        start = selectedDate;
        end = selectedDate;
      } else if (period !== "all") {
        const today = new Date();
        const endDate = today.toISOString().split('T')[0];
        let startDate = new Date();
        
        if (period === "daily") {
          startDate = today;
        } else if (period === "weekly") {
          startDate.setDate(today.getDate() - 7);
        } else if (period === "monthly") {
          startDate.setMonth(today.getMonth() - 1);
        }
        
        start = startDate.toISOString().split('T')[0];
        end = endDate;
      }

      const response = await userActivityLogApi.getAll({
        page,
        limit: pagination.limit,
        start,
        end,
        query: searchQuery
      });

      // Handle paginated response
      if (response && response.data) {
        setActivities(response.data);
        if (response.meta) {
          setPagination({
            page: response.meta.current_page,
            limit: response.meta.per_page,
            total: response.meta.total,
            totalPages: response.meta.last_page
          });
        }
      } else {
        setActivities(response || []);
      }
    } catch (error) {
      console.error("Failed to fetch activities:", error);
      toast.error((error as Error)?.message || "Failed to load student activities.");
    } finally {
      setLoading(false);
    }
  }, [period, selectedDate, searchQuery, pagination.limit]);

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchActivities(1);
  }, [fetchActivities, period, selectedDate]);

  const columns: Column<UserActivityLog>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "user",
      header: "User",
      render: (item: any) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{item.user?.name || item.student?.name || "Unknown User"}</span>
          <span className="text-xs text-slate-500">{item.user?.email || item.student?.email || "No email"}</span>
        </div>
      ),
    },
    {
      key: "activity_type",
      header: "Activity Type",
      render: (item: UserActivityLog) => {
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
      render: (item: UserActivityLog) => (
        <span className="text-slate-600 text-sm max-w-[300px] inline-block truncate" title={item.description}>
          {item.description}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Time",
      render: (item: UserActivityLog) => (
        <div className="flex items-center gap-1.5 text-slate-500 text-sm">
          <Clock className="h-3.5 w-3.5" />
          {item.created_at ? new Date(item.created_at).toLocaleString() : 'N/A'}
        </div>
      ),
    },
  ];

  const actions = [
    {
      label: "View Details",
      icon: Eye,
      onClick: (item: UserActivityLog) => {
        toast.info(`Details for activity #${item.id}`);
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-row items-center justify-between gap-1">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Activities</h1>
          <p className="text-muted-foreground">
            Monitor real-time participation and platform engagement.
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleRefresh}
          className="gap-2 border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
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

      {/* Filters Section */}
      <div className="flex flex-col lg:flex-row gap-6 items-end bg-white p-6 rounded-xl border border-slate-200 shadow-md">
        <div className="flex-1 space-y-3 w-full">
          <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Filter className="h-4 w-4 text-primary" />
            Time Period
          </label>
          <Tabs value={period} onValueChange={(v) => {
            setPeriod(v);
            setSelectedDate("");
          }} className="w-full">
            <TabsList className="grid grid-cols-4 w-full max-w-lg bg-slate-100/50 p-1">
              <TabsTrigger value="daily" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Daily</TabsTrigger>
              <TabsTrigger value="weekly" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Weekly</TabsTrigger>
              <TabsTrigger value="monthly" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Monthly</TabsTrigger>
              <TabsTrigger value="all" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Lifetime</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="w-full lg:w-auto space-y-3">
          <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-primary" />
            Specific Day Search
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1 lg:w-[220px]">
              <Input 
                type="date"
                className="w-full border-slate-200 focus:ring-primary h-10"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                }}
              />
            </div>
            <Button 
              onClick={() => {
                if (selectedDate) {
                  setPeriod("custom");
                  fetchActivities(1);
                } else {
                  toast.error("Please select a date first");
                }
              }}
              className="bg-primary hover:bg-primary/90 text-white shadow-sm h-10 px-4"
            >
              Search
            </Button>
          </div>
        </div>

        <Button 
          variant="outline" 
          onClick={() => {
            setPeriod("all");
            setSelectedDate("");
            setSearchQuery("");
            fetchActivities(1);
          }}
          className="text-slate-500 border-slate-200 hover:bg-slate-50 h-10"
        >
          Reset All
        </Button>
      </div>

      <AdminDataTable
        title="Activity Logs"
        description="A list of activities on the platform."
        data={activities}
        columns={columns}
        actions={actions}
        loading={loading}
        pagination={pagination}
        onPageChange={(page) => fetchActivities(page)}
        onSearch={(query) => {
          setSearchQuery(query);
          fetchActivities(1);
        }}
        emptyMessage="No activity logs found for the selected criteria."
      />
    </div>
  );
}
