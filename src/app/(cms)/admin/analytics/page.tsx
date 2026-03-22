"use client";

import React, { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  Cell,
  PieChart,
  Pie,
  Legend
} from "recharts";
import { 
  Users, 
  BookOpen, 
  FileText, 
  GraduationCap, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight,
  Download,
  Calendar,
  Filter
} from "lucide-react";
import { adminApi, AdminDashboardData, AdminStatsData } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function AnalyticsPage() {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [statsData, setStatsData] = useState<AdminStatsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const [dbResult, statsResult] = await Promise.all([
        adminApi.getAdminDashboard(),
        adminApi.getStats()
      ]);
      setDashboardData(dbResult);
      setStatsData(statsResult);
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      toast.error("Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  // Mock data for charts (to be replaced with real API data if available)
  const growthData = [
    { name: 'Jan', users: 400, exams: 240 },
    { name: 'Feb', users: 300, exams: 139 },
    { name: 'Mar', users: 200, exams: 980 },
    { name: 'Apr', users: 278, exams: 390 },
    { name: 'May', users: 189, exams: 480 },
    { name: 'Jun', users: 239, exams: 380 },
    { name: 'Jul', users: 349, exams: 430 },
  ];

  const categoryData = [
    { name: 'Grade 12', value: 400 },
    { name: 'Grade 8', value: 300 },
    { name: 'University', value: 300 },
    { name: 'Language', value: 200 },
  ];

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Platform Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Comprehensive reports and data visualizations for the entire platform.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Calendar className="h-4 w-4" />
            Last 30 Days
          </Button>
          <Button className="gap-2">
            <Download className="h-4 w-4" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Main Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Students</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_users || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +12%
                  </span>
                </div>
              </div>
              <div className="bg-blue-50 p-2.5 rounded-xl">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Active Exams</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_exams || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +5%
                  </span>
                </div>
              </div>
              <div className="bg-orange-50 p-2.5 rounded-xl">
                <FileText className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Questions</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_questions || 0}</h3>
                  <span className="text-xs font-medium text-red-600 flex items-center">
                    <ArrowDownRight className="h-3 w-3 mr-0.5" />
                    -2%
                  </span>
                </div>
              </div>
              <div className="bg-green-50 p-2.5 rounded-xl">
                <BookOpen className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Exam Attempts</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_exam_attempts || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +18%
                  </span>
                </div>
              </div>
              <div className="bg-purple-50 p-2.5 rounded-xl">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Growth Chart */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200">
          <CardHeader>
            <CardTitle>Growth Trends</CardTitle>
            <CardDescription>User registrations vs Exam attempts over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    stroke="#94a3b8" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `${value}`} 
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="users" 
                    stroke="#3b82f6" 
                    strokeWidth={2} 
                    dot={{ r: 4, fill: '#3b82f6' }}
                    activeDot={{ r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="exams" 
                    stroke="#10b981" 
                    strokeWidth={2} 
                    dot={{ r: 4, fill: '#10b981' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Category Distribution */}
        <Card className="shadow-sm border-slate-200">
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
            <CardDescription>Percentage of exams by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="students">Student Performance</TabsTrigger>
          <TabsTrigger value="content">Content Engagement</TabsTrigger>
          <TabsTrigger value="revenue">Financial Summary</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Recent Top Performers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
                          {i}
                        </div>
                        <div>
                          <p className="text-sm font-medium">Student Name {i}</p>
                          <p className="text-xs text-slate-500">Completed Grade 12 Mock #2</p>
                        </div>
                      </div>
                      <Badge variant="success">98%</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Popular Exams</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {['Maths Grade 12', 'English Entrance', 'Biology Model', 'Chemistry Coc'].map((exam, i) => (
                    <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                      <div>
                        <p className="text-sm font-medium">{exam}</p>
                        <p className="text-xs text-slate-500">{120 - i * 15} attempts this week</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{Math.min(100, 85 + i)}%</p>
                        <p className="text-[10px] text-slate-400">Avg Score</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="students">
           <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Detailed Student Metrics</CardTitle>
              <CardDescription>Retention, Engagement, and Completion rates.</CardDescription>
            </CardHeader>
            <CardContent className="h-[200px] flex items-center justify-center text-slate-400 italic">
               Student performance detailed charts will be implemented here.
            </CardContent>
           </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
