"use client";

import React, { useEffect, useState, Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Users, 
  GraduationCap, 
  Clock, 
  Search, 
  TrendingUp, 
  Globe, 
  MapPin,
  Loader2,
  Calendar,
  DollarSign,
  Filter,
  Download,
  Activity,
  Target,
  BarChart3,
  PieChart as PieChartIcon
} from "lucide-react";
import { adminApi } from "@/lib/api";
import { toast } from "sonner";
import { DashboardErrorBoundary } from "@/components/error-boundary";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line,
  Area,
  AreaChart,
  Legend
} from "@/lib/charts";

export default function ScholarshipPreferencesPage() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [preferences, setPreferences] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [timeRange, setTimeRange] = useState('7d');
  const [selectedMetric, setSelectedMetric] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [trendData, setTrendData] = useState<any[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    fetchTrendData();
  }, [timeRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [overviewData, statsData] = await Promise.all([
        adminApi.getScholarshipPreferenceOverview(),
        adminApi.getScholarshipPreferenceStats()
      ]);
      setOverview(overviewData);
      setStats(statsData);
      setPreferences(overviewData.recent_preferences || []);
    } catch (error) {
      console.error("Failed to fetch scholarship preferences data:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setPreferences(overview?.recent_preferences || []);
      return;
    }

    try {
      setSearching(true);
      const results = await adminApi.getScholarshipPreferences(searchQuery);
      setPreferences(results.data || results);
    } catch (error) {
      console.error("Search failed:", error);
      toast.error("Failed to search preferences");
    } finally {
      setSearching(false);
    }
  };

  const exportData = () => {
    const csvContent = [
      ['Student Name', 'Email', 'Type', 'Education Level', 'Location', 'Amount Range', 'Deadline Range', 'Created Date'],
      ...preferences.map(item => [
        item.student?.name || 'Anonymous',
        item.student?.email || '',
        item.scholarship_type?.type_name || 'Any Type',
        item.preferred_education_level?.replace('_', ' ') || '',
        item.preferred_location || 'Flexible',
        `${item.preferred_currency || '$'} ${item.preferred_amount_min || '0'} - ${item.preferred_amount_max || 'Any'}`,
        item.preferred_deadline_range?.replace('_', ' ') || '',
        new Date(item.created_at).toLocaleDateString()
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scholarship-preferences-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Data exported successfully');
  };

  const fetchTrendData = async () => {
    try {
      const data = await adminApi.getScholarshipPreferenceTrends(timeRange);
      setTrendData(data || []);
    } catch (error) {
      console.error("Failed to fetch trend data:", error);
      setTrendData([]);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
          <p className="text-muted-foreground font-medium">Loading analytics...</p>
        </div>
      </div>
    );
  }

  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

// Safe chart wrapper to prevent initialization errors
const SafeChartWrapper = ({ children, height = 300, data }: { children: React.ReactNode; height?: number; data?: any[] }) => {
  const [hasError, setHasError] = useState(false);
  
  if (hasError) {
    return (
      <div style={{ height: `${height}px` }} className="w-full flex items-center justify-center">
        <div className="text-center text-slate-500">
          <p className="text-sm">Chart unavailable</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: `${height}px` }} className="w-full">
      <ErrorBoundary
        fallback={
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-slate-500">
              <p className="text-sm">Chart loading error</p>
            </div>
          </div>
        }
        onError={() => setHasError(true)}
      >
        <Suspense fallback={
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          </div>
        }>
          {children}
        </Suspense>
      </ErrorBoundary>
    </div>
  );
};

// Simple error boundary component
class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode; onError?: () => void },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Chart Error Boundary caught an error:', error, errorInfo);
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}

  const educationLevelData = stats?.preferences_by_education_level?.map((item: any) => ({
    name: item.preferred_education_level.replace('_', ' ').toUpperCase(),
    value: item.count
  })) || [];

  const typeData = stats?.preferences_by_type?.map((item: any) => ({
    name: item.scholarship_type?.type_name || "Unknown",
    value: item.count
  })) || [];

  const deadlineData = stats?.preferences_by_deadline_range?.map((item: any) => ({
    name: item.preferred_deadline_range.replace('_', ' ').toUpperCase(),
    value: item.count
  })) || [];

  // Safety check for data availability
  const hasValidData = overview && stats && Array.isArray(educationLevelData) && educationLevelData.length > 0;

  return (
    <DashboardErrorBoundary onRetry={fetchDashboardData}>
      <div className="p-6 space-y-8 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Scholarship Preferences</h1>
          <p className="text-slate-500 mt-1">Global student demand and preference analytics</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-500 bg-white p-2 px-4 rounded-xl shadow-sm border border-slate-100">
            <Calendar className="h-4 w-4" />
            <span>Real-time Data Overview</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2"
          >
            <Filter className="h-4 w-4" />
            Filters
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportData}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Enhanced Filters */}
      {showFilters && (
        <Card className="border-0 shadow-sm rounded-2xl bg-white p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-600 mb-2 block">Time Range</label>
              <select 
                value={timeRange} 
                onChange={(e) => setTimeRange(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#594fb6] focus:border-[#594fb6]"
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-2 block">Metric Focus</label>
              <select 
                value={selectedMetric} 
                onChange={(e) => setSelectedMetric(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#594fb6] focus:border-[#594fb6]"
              >
                <option value="all">All Metrics</option>
                <option value="preferences">Preferences</option>
                <option value="amount">Amount Analysis</option>
                <option value="location">Location Analysis</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-2 block">Data View</label>
              <div className="flex gap-2">
                <Button
                  variant={selectedMetric === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedMetric('all')}
                  className="flex items-center gap-2"
                >
                  <BarChart3 className="h-4 w-4" />
                  Overview
                </Button>
                <Button
                  variant={selectedMetric === 'trends' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedMetric('trends')}
                  className="flex items-center gap-2"
                >
                  <Activity className="h-4 w-4" />
                  Trends
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Enhanced Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-0 shadow-sm rounded-2xl bg-white hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Total Preferences</p>
                <h3 className="text-3xl font-bold text-slate-900">{overview?.overview?.total_preferences || 0}</h3>
              </div>
              <div className="p-3 rounded-xl bg-purple-50 text-[#594fb6]">
                <Users className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-emerald-600 gap-1">
              <TrendingUp className="h-3 w-3" />
              <span>Cumulative interests documented</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm rounded-2xl bg-white hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Active Today</p>
                <h3 className="text-3xl font-bold text-slate-900">{overview?.overview?.active_students_today || 0}</h3>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                <GraduationCap className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-emerald-600 gap-1">
              <span>{overview?.overview?.today_preferences || 0} new preferences today</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm rounded-2xl bg-white hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Avg. Min Amount</p>
                <h3 className="text-3xl font-bold text-slate-900">${stats?.average_preferences?.average_amount_min || 0}</h3>
              </div>
              <div className="p-3 rounded-xl bg-orange-50 text-orange-600">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400 font-medium">Desired minimum grant</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm rounded-2xl bg-white hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Auto-Apply Enabled</p>
                <h3 className="text-3xl font-bold text-slate-900">{stats?.feature_usage?.auto_apply_enabled || 0}</h3>
              </div>
              <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
                <Clock className="h-6 w-6" />
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400 font-medium">Students opt-in for auto-matching</p>
          </CardContent>
        </Card>
      </div>

      {/* Trends Analysis Section */}
      {selectedMetric === 'trends' && trendData.length > 0 && (
        <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
          <CardHeader className="border-b border-slate-50">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#594fb6]" />
              Preference Trends Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <SafeChartWrapper height={400} data={trendData}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{fill: '#f8fafc'}}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="preferences" 
                    stroke="#4F46E5" 
                    strokeWidth={2}
                    dot={{ fill: '#4F46E5', r: 4 }}
                    name="Preferences"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="activeStudents" 
                    stroke="#10B981" 
                    strokeWidth={2}
                    dot={{ fill: '#10B981', r: 4 }}
                    name="Active Students"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="avgAmount" 
                    stroke="#F59E0B" 
                    strokeWidth={2}
                    dot={{ fill: '#F59E0B', r: 4 }}
                    name="Avg Amount ($)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </SafeChartWrapper>
          </CardContent>
        </Card>
      )}

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
          <CardHeader className="border-b border-slate-50">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Globe className="h-5 w-5 text-[#594fb6]" />
              Preferences by Scholarship Type
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pb-2">
            <SafeChartWrapper data={typeData}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{fill: '#f8fafc'}}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {typeData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </SafeChartWrapper>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
          <CardHeader className="border-b border-slate-50">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-purple-500" />
              Education Level Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <SafeChartWrapper data={educationLevelData}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={educationLevelData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {educationLevelData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
            </SafeChartWrapper>
          </CardContent>
        </Card>
      </div>

      {/* Advanced Analytics Section */}
      {selectedMetric === 'amount' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-500" />
                Amount Range Distribution
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <SafeChartWrapper data={deadlineData}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={deadlineData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip 
                      cursor={{fill: '#f8fafc'}}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#10B981" 
                      fill="#10B981" 
                      fillOpacity={0.3}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </SafeChartWrapper>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Target className="h-5 w-5 text-orange-500" />
                Deadline Preference Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <SafeChartWrapper data={deadlineData}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deadlineData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip 
                      cursor={{fill: '#f8fafc'}}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {deadlineData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </SafeChartWrapper>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Table Content */}
      <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-white">
        <CardHeader className="border-b border-slate-50 flex flex-row items-center justify-between pb-6">
          <CardTitle className="text-lg font-bold">Recent Student Preferences</CardTitle>
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search student or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-10 h-10 border-slate-200 rounded-xl focus:ring-[#594fb6]"
            />
            {searching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-300" />}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-4 px-6 text-left">Student</th>
                  <th className="py-4 px-6 text-left">Pref. Type</th>
                  <th className="py-4 px-6 text-left">Level</th>
                  <th className="py-4 px-6 text-left">Location</th>
                  <th className="py-4 px-6 text-left">Range</th>
                  <th className="py-4 px-6 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preferences.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      No preferences found.
                    </td>
                  </tr>
                ) : (
                  preferences.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900">{item.student?.name || "Anonymous"}</span>
                          <span className="text-xs text-slate-400">{item.student?.email}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant="outline" className="bg-purple-50/30 text-[#594fb6] border-purple-100 font-medium">
                          {item.scholarship_type?.type_name || "Any Type"}
                        </Badge>
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant="outline" className="capitalize text-slate-600 border-slate-200">
                          {item.preferred_education_level?.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-1.5 text-slate-600 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {item.preferred_location || "Flexible"}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex flex-col font-medium text-slate-700">
                          <span>{item.preferred_currency || "$"} {item.preferred_amount_min || "0"} - {item.preferred_amount_max || "Any"}</span>
                          <span className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.preferred_deadline_range?.replace('_', ' ')}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right text-slate-500 font-medium px-8">
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
    </DashboardErrorBoundary>
  );
}
