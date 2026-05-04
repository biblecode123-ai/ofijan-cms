"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  Users, 
  Settings, 
  TrendingUp, 
  RefreshCw,
  Sparkles,
  Download,
  Activity,
  Code,
  ArrowRight
} from "lucide-react";
import { toast } from "sonner";
import { adminApi, CareerAnalyticsData } from "@/lib/api";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area
} from "@/lib/charts";

type TimePeriod = "daily" | "weekly" | "monthly" | "lifetime";

export function CareerAnalytics() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CareerAnalyticsData | null>(null);
  const [activities, setActivities] = useState<any[]>([]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, activitiesRes] = await Promise.all([
        adminApi.getCareerAnalytics(),
        adminApi.getRecentActivity()
      ]);
      
      setData(analyticsRes);
      setActivities(activitiesRes);
    } catch (error) {
      console.error("Failed to fetch career analytics:", error);
      toast.error("Failed to load real-time analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const COLORS = ['#594fb6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Time Period Filter */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black tracking-tight text-slate-800 hidden md:block">Real-time Analytics</h2>
        <div className="flex items-center gap-2">
           <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchData}
            className="rounded-xl border-slate-200 font-bold text-xs uppercase tracking-widest px-4 h-10 hover:bg-slate-50 transition-all shadow-sm group"
           >
            <RefreshCw className={`h-3 w-3 mr-2 ${loading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
            Refresh Data
           </Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex flex-col items-center justify-center min-h-[300px] space-y-4">
          <RefreshCw className="h-8 w-8 animate-spin text-[#594fb6]" />
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs animate-pulse">Synchronizing Intelligence...</p>
        </div>
      ) : data ? (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-0 shadow-sm bg-white rounded-[2rem] overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-[#594fb6]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <CardContent className="p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 relative z-10">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Total Profiles</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.total_cvs.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      Live Data
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-purple-50 to-purple-100/50 p-4 rounded-2xl text-[#594fb6] group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 shadow-sm border border-purple-100/50 relative z-10">
                    <FileText className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white rounded-[2rem] overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <CardContent className="p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 relative z-10">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Market Interest</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.total_preferences.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      Interactions
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 p-4 rounded-2xl text-emerald-600 group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-500 shadow-sm border border-emerald-100/50 relative z-10">
                    <Sparkles className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white rounded-[2rem] overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <CardContent className="p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 relative z-10">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Active Profiles</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.summary.active_profiles.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      Active
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-amber-50 to-amber-100/50 p-4 rounded-2xl text-amber-600 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 shadow-sm border border-amber-100/50 relative z-10">
                    <Users className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm bg-white rounded-[2rem] overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <CardContent className="p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 relative z-10">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Completion Rate</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.summary.completion_rate}%</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      Engaged
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-purple-50 to-purple-100/50 p-4 rounded-2xl text-purple-600 group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-500 shadow-sm border border-purple-100/50 relative z-10">
                    <Download className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Timeline Area Chart */}
            <Card className="lg:col-span-2 border-0 shadow-sm rounded-3xl bg-white overflow-hidden group">
              <CardHeader className="bg-slate-50/30 border-b border-slate-100/50 py-6 px-8">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-purple-100 text-[#594fb6] rounded-xl group-hover:bg-[#594fb6] group-hover:text-white transition-colors shadow-sm ring-4 ring-purple-50">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-black text-slate-900 tracking-tight">Generation Volume</CardTitle>
                      <CardDescription className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-0.5">CVs vs Letters over selected period</CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-10">
                 <div className="h-[340px] w-full relative">
                  {loading && (
                    <div className="absolute inset-0 z-10 bg-white/50 backdrop-blur-sm flex items-center justify-center rounded-xl">
                      <RefreshCw className="h-6 w-6 animate-spin text-[#594fb6]" />
                    </div>
                  )}
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.cv_activity_trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCvs" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#594fb6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#594fb6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} fontWeight={800} axisLine={false} tickLine={false} dy={15} />
                      <YAxis stroke="#94a3b8" fontSize={10} fontWeight={800} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 40px -5px rgb(0 0 0 / 0.1)', padding: '16px' }}
                        labelStyle={{ fontWeight: 900, color: '#0f172a', marginBottom: '10px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em' }}
                        itemStyle={{ fontWeight: 800, fontSize: '13px', padding: '4px 0' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="cvs"
                        name="New Profiles"
                        stroke="#594fb6"
                        strokeWidth={4}
                        fillOpacity={1}
                        fill="url(#colorCvs)"
                        activeDot={{ r: 8, strokeWidth: 0, fill: '#594fb6', filter: 'drop-shadow(0px 4px 6px rgba(89, 79, 182, 0.4))' }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Top Skills Added */}
            <Card className="lg:col-span-1 border-0 shadow-sm rounded-3xl bg-white overflow-hidden group">
              <CardHeader className="bg-slate-50/30 border-b border-slate-100/50 py-6 px-8">
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-amber-100 text-amber-600 rounded-xl group-hover:bg-amber-600 group-hover:text-white transition-colors shadow-sm ring-4 ring-amber-50">
                    <Code className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-black text-slate-900 tracking-tight">Core Competencies</CardTitle>
                    <CardDescription className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-0.5">Top industries by student preference</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-10">
                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.top_career_categories} layout="vertical" margin={{ left: 15, right: 30, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E2E8F0" />
                      <XAxis type="number" hide />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        fontSize={11} 
                        fontWeight={800}
                        tickLine={false} 
                        axisLine={false} 
                        width={90} 
                        className="text-slate-700"
                        tick={{ fill: '#475569' }}
                      />
                      <Tooltip 
                        cursor={{fill: '#f8fafc', radius: 8}}
                        contentStyle={{ borderRadius: '16px', border: '1px solid #f1f5f9', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                        itemStyle={{ fontWeight: 800, color: '#334155' }}
                        labelStyle={{ display: 'none' }}
                      />
                      <Bar dataKey="value" name="Interest Score" radius={[0, 12, 12, 0]} barSize={26}>
                        {data.top_career_categories.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} fillOpacity={0.9} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* User Activity Feed */}
          <Card className="border-0 shadow-sm overflow-hidden bg-white rounded-3xl">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100/60 py-8 px-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div className="p-3.5 bg-white rounded-2xl shadow-sm border border-slate-100 ring-4 ring-slate-50">
                    <Settings className="h-6 w-6 text-slate-700 animate-spin-slow" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl font-black text-slate-900 tracking-tight">Live Engagement</CardTitle>
                    <CardDescription className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">Platform Activity Stream</CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/20 border-b border-slate-100/50 hover:bg-transparent">
                      <TableHead className="font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] py-6 pl-10 whitespace-nowrap border-r border-slate-50/50">User Segment</TableHead>
                      <TableHead className="font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] py-6 pl-8 whitespace-nowrap w-2/5">Action Detected</TableHead>
                      <TableHead className="font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] py-6 text-center whitespace-nowrap">Timestamp</TableHead>
                      <TableHead className="text-right py-6 pr-10 whitespace-nowrap"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activities.length > 0 ? activities.map((activity: any) => (
                      <TableRow key={activity.id} className="hover:bg-slate-50/30 transition-all border-b border-slate-50/50 group">
                        <TableCell className="py-6 pl-10 border-r border-slate-50/50 whitespace-nowrap">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 rounded-full bg-slate-100 group-hover:bg-purple-100 flex items-center justify-center font-black text-slate-600 group-hover:text-[#594fb6] transition-colors shadow-sm uppercase">
                                {activity.user_name?.substring(0,2) || 'SY'}
                             </div>
                             <span className="font-black text-slate-700 group-hover:text-slate-900 transition-colors">{activity.user_name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="pl-8 whitespace-nowrap">
                          <Badge variant="outline" className={`border-0 font-black text-xs uppercase tracking-widest px-4 py-2 rounded-xl shadow-sm bg-slate-50 text-slate-700`}>
                            {activity.description}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center whitespace-nowrap">
                           <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{new Date(activity.created_at).toLocaleDateString()}</span>
                        </TableCell>
                        <TableCell className="text-right pr-10 whitespace-nowrap">
                          <Button variant="ghost" size="sm" className="h-12 w-12 rounded-2xl hover:bg-slate-100 hover:shadow-inner transition-all border border-transparent hover:border-slate-200 text-slate-400">
                            <ArrowRight className="h-5 w-5 group-hover:text-[#594fb6] group-hover:translate-x-1 transition-all" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )) : (
                      <TableRow>
                        <TableCell colSpan={4} className="py-12 text-center text-slate-400 font-bold uppercase tracking-widest text-xs">
                          No recent system activity detected
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
