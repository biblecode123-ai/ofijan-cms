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
} from "recharts";

type TimePeriod = "daily" | "weekly" | "monthly" | "lifetime";

export function CareerAnalytics() {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<TimePeriod>("weekly");
  const [data, setData] = useState<any>(null);

  const fetchAnalytics = async (selectedPeriod: TimePeriod) => {
    try {
      setLoading(true);
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 800));

      // Mock Data Generation based on Period
      let multiplier = 1;
      if (selectedPeriod === "daily") multiplier = 0.1;
      if (selectedPeriod === "monthly") multiplier = 4;
      if (selectedPeriod === "lifetime") multiplier = 48;

      const mockData = {
        total_cvs: Math.floor(1245 * multiplier),
        total_letters: Math.floor(892 * multiplier),
        active_users: Math.floor(540 * multiplier),
        total_downloads: Math.floor(3402 * multiplier),
        growth: Math.floor((Math.random() * 20) + 5), // Growth %

        trends: Array.from({ length: 7 }).map((_, i) => ({
          name: selectedPeriod === "daily" ? `${i * 4}:00` : selectedPeriod === "weekly" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i] : selectedPeriod === "monthly" ? `Week ${i + 1}` : `Year ${2020 + i}`,
          cvs: Math.floor(Math.random() * 100 * multiplier) + 10,
          letters: Math.floor(Math.random() * 60 * multiplier) + 5
        })),

        topSkills: [
          { name: "React.js", count: Math.floor(340 * multiplier) },
          { name: "TypeScript", count: Math.floor(280 * multiplier) },
          { name: "Node.js", count: Math.floor(250 * multiplier) },
          { name: "Tailwind UI", count: Math.floor(210 * multiplier) },
          { name: "Figma", count: Math.floor(180 * multiplier) }
        ],

        recent_activities: Array.from({ length: 5 }).map((_, i) => ({
          id: i,
          user: `User${Math.floor(Math.random() * 1000)}`,
          action: ["Created CV", "Exported PDF", "Generated Cover Letter", "Updated Preferences"][Math.floor(Math.random() * 4)],
          time: ["2 mins ago", "15 mins ago", "1 hour ago", "3 hours ago", "5 hours ago"][i],
          status: "success"
        }))
      };

      setData(mockData);
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(period);
  }, [period]);

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Time Period Filter */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black tracking-tight text-slate-800 hidden md:block">Analytics Overview</h2>
        <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl md:ml-auto shadow-sm border border-slate-200/60 ring-4 ring-slate-50/50">
          {(["daily", "weekly", "monthly", "lifetime"] as TimePeriod[]).map((p) => (
            <Button
              key={p}
              variant="ghost"
              size="sm"
              onClick={() => setPeriod(p)}
              className={`capitalize text-xs font-black tracking-widest px-6 rounded-xl transition-all duration-300 ${
                period === p 
                  ? "bg-white text-blue-600 shadow-md transform scale-105 border border-slate-100" 
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              }`}
            >
              {p}
            </Button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="flex flex-col items-center justify-center min-h-[300px] space-y-4">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs animate-pulse">Synchronizing Intelligence...</p>
        </div>
      ) : data ? (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-0 shadow-sm bg-white rounded-[2rem] overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <CardContent className="p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2 relative z-10">
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">CVs Authored</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.total_cvs.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      +{data.growth}% vs prev
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 p-4 rounded-2xl text-blue-600 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 shadow-sm border border-blue-100/50 relative z-10">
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
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">AI Letters</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.total_letters.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      +{(data.growth * 1.5).toFixed(0)}% vs prev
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
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Active Users</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.active_users.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      Steady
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
                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">PDF Exports</p>
                    <h3 className="text-4xl font-black text-slate-900 tracking-tighter">{data.total_downloads.toLocaleString()}</h3>
                    <div className="flex items-center gap-1.5 mt-3 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                      <TrendingUp className="h-3 w-3" />
                      +{data.growth + 12}% vs prev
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
                    <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-colors shadow-sm ring-4 ring-blue-50">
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
                      <RefreshCw className="h-6 w-6 animate-spin text-blue-500" />
                    </div>
                  )}
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCvs" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorLetters" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} fontWeight={800} axisLine={false} tickLine={false} dy={15} />
                      <YAxis stroke="#94a3b8" fontSize={10} fontWeight={800} axisLine={false} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 40px -5px rgb(0 0 0 / 0.1)', padding: '16px' }}
                        labelStyle={{ fontWeight: 900, color: '#0f172a', marginBottom: '10px', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em' }}
                        itemStyle={{ fontWeight: 800, fontSize: '13px', padding: '4px 0' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="letters"
                        name="Cover Letters"
                        stroke="#10B981"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorLetters)"
                        activeDot={{ r: 6, strokeWidth: 0 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="cvs"
                        name="Resumes / CVs"
                        stroke="#3B82F6"
                        strokeWidth={4}
                        fillOpacity={1}
                        fill="url(#colorCvs)"
                        activeDot={{ r: 8, strokeWidth: 0, fill: '#3B82F6', filter: 'drop-shadow(0px 4px 6px rgba(59, 130, 246, 0.4))' }}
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
                    <CardDescription className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-0.5">Top skills added by users</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 pt-10">
                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.topSkills} layout="vertical" margin={{ left: 15, right: 30, top: 0, bottom: 0 }}>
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
                      <Bar dataKey="count" name="Users Added" radius={[0, 12, 12, 0]} barSize={26}>
                        {data.topSkills.map((entry: any, index: number) => (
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
                    {data.recent_activities.map((activity: any) => (
                      <TableRow key={activity.id} className="hover:bg-slate-50/30 transition-all border-b border-slate-50/50 group">
                        <TableCell className="py-6 pl-10 border-r border-slate-50/50 whitespace-nowrap">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 rounded-full bg-slate-100 group-hover:bg-blue-100 flex items-center justify-center font-black text-slate-600 group-hover:text-blue-600 transition-colors shadow-sm uppercase">
                                {activity.user.substring(0,2)}
                             </div>
                             <span className="font-black text-slate-700 group-hover:text-slate-900 transition-colors">{activity.user}</span>
                          </div>
                        </TableCell>
                        <TableCell className="pl-8 whitespace-nowrap">
                          <Badge variant="outline" className={`border-0 font-black text-xs uppercase tracking-widest px-4 py-2 rounded-xl shadow-sm ${
                            activity.action.includes("PDF") ? "bg-purple-50 text-purple-700" :
                            activity.action.includes("CV") ? "bg-blue-50 text-blue-700" :
                            activity.action.includes("Letter") ? "bg-emerald-50 text-emerald-700" :
                            "bg-slate-50 text-slate-700"
                          }`}>
                            {activity.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center whitespace-nowrap">
                           <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{activity.time}</span>
                        </TableCell>
                        <TableCell className="text-right pr-10 whitespace-nowrap">
                          <Button variant="ghost" size="sm" className="h-12 w-12 rounded-2xl hover:bg-slate-100 hover:shadow-inner transition-all border border-transparent hover:border-slate-200 text-slate-400">
                            <ArrowRight className="h-5 w-5 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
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
