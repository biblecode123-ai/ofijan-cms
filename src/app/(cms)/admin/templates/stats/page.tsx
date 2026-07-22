"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { templateApi, type Template } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Download, Crown, FileText, BarChart3 } from "lucide-react";
import { 
  BarChart, 
  PieChart, 
  Pie, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Cell 
} from "@/lib/charts";

export default function TemplateStatsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      loadTemplates();
    }
  }, [isAuthenticated]);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const data = await templateApi.getAll();
      const rawData = (data as any)?.data || data;
      setTemplates(Array.isArray(rawData) ? rawData : []);
    } catch (error: any) {
      console.error("[Stats] Error loading templates:", error);
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  // Stats calculations
  const stats = useMemo(() => {
    const safeTemplates = Array.isArray(templates) ? templates : [];
    const total = safeTemplates.length;
    const premium = safeTemplates.filter((t) => t.is_premium).length;
    const free = safeTemplates.filter((t) => !t.is_premium).length;
    const totalDownloads = safeTemplates.reduce((sum, t) => sum + (t.downloads_count || 0), 0);
    
    // Top templates by downloads
    const topTemplates = [...safeTemplates]
      .sort((a, b) => (b.downloads_count || 0) - (a.downloads_count || 0))
      .slice(0, 10);

    return { total, premium, free, totalDownloads, topTemplates };
  }, [templates]);

  // Chart data - downloads by category
  const categoryData = useMemo(() => {
    const categoryMap = new Map<string, number>();
    const safeTemplates = Array.isArray(templates) ? templates : [];
    safeTemplates.forEach((t) => {
      const categoryName = (t.category as any)?.name || (typeof t.category === 'string' ? t.category : "Uncategorized");
      categoryMap.set(categoryName, (categoryMap.get(categoryName) || 0) + (t.downloads_count || 0));
    });
    return Array.from(categoryMap.entries()).map(([name, downloads]) => ({ name, downloads }));
  }, [templates]);

  // Chart data - premium vs free
  const typeData = useMemo(() => [
    { name: "Premium", value: stats.premium, color: "#f59e0b" },
    { name: "Free", value: stats.free, color: "#10b981" },
  ], [stats]);

  // Auth loading
  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-slate-500">Checking authentication...</span>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <div className="p-4 bg-amber-100 rounded-full mb-4">
          <BarChart3 className="h-8 w-8 text-amber-600" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">Authentication Required</h2>
        <p className="text-slate-500 mt-2 mb-4">Please log in to view analytics.</p>
        <Button onClick={() => router.push("/login")}>Go to Login</Button>
      </div>
    );
  }

  // Loading
  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-slate-500">Loading stats...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Template Analytics</h1>
        <p className="text-slate-500 mt-1">Download statistics and performance metrics</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Templates</p>
                <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <FileText className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Premium</p>
                <p className="text-2xl font-bold text-slate-900">{stats.premium}</p>
              </div>
              <div className="p-3 bg-amber-100 rounded-lg">
                <Crown className="h-6 w-6 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Free</p>
                <p className="text-2xl font-bold text-slate-900">{stats.free}</p>
              </div>
              <div className="p-3 bg-emerald-100 rounded-lg">
                <Download className="h-6 w-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Downloads</p>
                <p className="text-2xl font-bold text-slate-900">{stats.totalDownloads}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Downloads by Category */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Downloads by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="downloads" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Premium vs Free */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Template Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Templates Table */}
      <Card>
        <CardHeader>
          <CardTitle>Top Downloaded Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rank</TableHead>
                <TableHead>Template</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Downloads</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.topTemplates.map((template, index) => (
                <TableRow key={template.id}>
                  <TableCell>
                    <Badge variant={index < 3 ? "default" : "secondary"}>
                      #{index + 1}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{template.title}</p>
                      <p className="text-sm text-slate-500 truncate max-w-xs">
                        {template.description}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {(template.category as any)?.name || (typeof template.category === 'string' ? template.category : "Uncategorized")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {template.is_premium ? (
                      <Badge className="bg-amber-100 text-amber-700">
                        <Crown className="h-3 w-3 mr-1" />
                        Premium
                      </Badge>
                    ) : (
                      <Badge variant="outline">Free</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {template.downloads_count || 0}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {stats.topTemplates.length === 0 && (
            <div className="text-center py-8">
              <TrendingUp className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No download data available yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
