"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adApi, type Ad } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Button } from "@/components/ui/button";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle, 
  CardDescription 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff, 
  Calendar, 
  Layout, 
  Type, 
  Loader2,
  RefreshCw,
  BarChart3,
  Info,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function AdminAdsPage() {
  const router = useRouter();
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

  const fetchAds = async () => {
    try {
      setLoading(true);
      const adsData = await adApi.getAll();
      const list: Ad[] = Array.isArray(adsData) ? adsData : [];
      setAds(list);
      // The backend has no /ads/statistics endpoint, so derive the summary
      // cards from the ads list that was just loaded.
      const now = Date.now();
      const placements = new Set<string>();
      let active = 0;
      let expired = 0;
      for (const ad of list) {
        if (ad.placement) placements.add(ad.placement);
        if (!ad.is_active) continue;
        const start = new Date(ad.start_date).getTime();
        const end = new Date(ad.expiration_date).getTime();
        if (!Number.isNaN(end) && end < now) expired += 1;
        else if ((Number.isNaN(start) || start <= now) && (Number.isNaN(end) || end >= now)) active += 1;
      }
      setStats({
        total_ads: list.length,
        active_ads: active,
        expired_ads: expired,
        ads_by_placement: Array.from(placements).map((placement) => ({ placement })),
      });
    } catch (err) {
      console.error("Failed to fetch ads:", err);
      toast.error((err as Error)?.message || "Failed to load advertisements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAds();
  }, []);

  const handleToggleActive = async (id: number) => {
    try {
      await adApi.toggleActive(id);
      toast.success("Ad status updated");
      fetchAds();
    } catch (err) {
      toast.error("Failed to update ad status");
    }
  };

  const handleDeleteAd = async (id: number) => {
    if (!confirm("Are you sure you want to delete this advertisement?")) return;
    try {
      await adApi.delete(id);
      toast.success("Ad deleted successfully");
      fetchAds();
    } catch (err) {
      toast.error("Failed to delete ad");
    }
  };

  const getStatusBadge = (ad: Ad) => {
    const now = new Date();
    const start = new Date(ad.start_date);
    const end = new Date(ad.expiration_date);

    if (!ad.is_active) return <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200">Inactive</Badge>;
    if (now < start) return <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-200">Scheduled</Badge>;
    if (now > end) return <Badge variant="destructive">Expired</Badge>;
    return <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-200">Active</Badge>;
  };

  const getAdTypeIcon = (type: string) => {
    switch (type) {
      case 'banner': return <Layout className="h-4 w-4 mr-2 text-blue-500" />;
      case 'popup': return <RefreshCw className="h-4 w-4 mr-2 text-purple-500" />;
      case 'video': return <BarChart3 className="h-4 w-4 mr-2 text-red-500" />;
      case 'text': return <Type className="h-4 w-4 mr-2 text-emerald-500" />;
      default: return <Info className="h-4 w-4 mr-2" />;
    }
  };

  return (
    <div className="container max-w-7xl py-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Advertisements</h1>
          <p className="text-muted-foreground">Manage your ad campaigns, placements, and performance.</p>
        </div>
        <Button onClick={() => router.push("/admin/ads/create")} className="shadow-lg shadow-primary/20">
          <Plus className="mr-2 h-4 w-4" />
          Create New Ad
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-premium-sm bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Ads</p>
                <p className="text-2xl font-bold mt-1">{stats?.total_ads || ads.length}</p>
              </div>
              <div className="bg-primary/10 p-2.5 rounded-xl">
                <Layout className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium-sm bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-500 uppercase tracking-wider">Active Now</p>
                <p className="text-2xl font-bold mt-1 text-emerald-600">{stats?.active_ads || 0}</p>
              </div>
              <div className="bg-emerald-100 p-2.5 rounded-xl">
                <Eye className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium-sm bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-red-500 uppercase tracking-wider">Expired</p>
                <p className="text-2xl font-bold mt-1 text-red-600">{stats?.expired_ads || 0}</p>
              </div>
              <div className="bg-red-100 p-2.5 rounded-xl">
                <EyeOff className="h-5 w-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-premium-sm bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-blue-500 uppercase tracking-wider">Placements</p>
                <p className="text-2xl font-bold mt-1 text-blue-600">{stats?.ads_by_placement?.length || 4}</p>
              </div>
              <div className="bg-blue-100 p-2.5 rounded-xl">
                <Layout className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-premium-lg bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm overflow-hidden">
        <CardHeader className="border-b px-6 py-4 flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-xl">Ad Campaigns</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative max-w-sm hidden md:block">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search ads..." 
                className="pl-9 h-9 w-[250px] bg-slate-100/50 dark:bg-slate-800/50 border-none"
              />
            </div>
            <Button variant="outline" size="icon" className="h-9 w-9 border-slate-200">
              <Filter className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-9 w-9 border-slate-200" onClick={fetchAds}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
              <TableRow>
                <TableHead className="w-[300px] pl-6">Campaign Info</TableHead>
                <TableHead>Type & Placement</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right pr-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      <p>Loading advertisements...</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : ads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Layout className="h-12 w-12 opacity-20" />
                      <p>No advertisements found.</p>
                      <Button variant="link" onClick={() => router.push("/admin/ads/create")}>Create your first campaign</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                ads.slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit).map((ad) => (
                  <TableRow key={ad.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <TableCell className="pl-6 py-4">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{safeRender(ad.title)}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-1">{safeRender(ad.description)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <div className="flex items-center text-sm">
                          {getAdTypeIcon(ad.ad_type)}
                          <span className="capitalize">{ad.ad_type}</span>
                        </div>
                        <div className="flex items-center text-xs text-muted-foreground">
                          <Layout className="h-3.5 w-3.5 mr-2 opacity-70" />
                          <span className="capitalize">{ad.placement}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <div className="flex items-center text-xs">
                          <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                          <span>Started: {new Date(ad.start_date).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 mr-2" />
                          <span>Expires: {new Date(ad.expiration_date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(ad)}
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => router.push(`/admin/ads/edit/${ad.id}`)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Campaign
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleToggleActive(ad.id)}>
                            {ad.is_active ? (
                              <>
                                <EyeOff className="mr-2 h-4 w-4" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <Eye className="mr-2 h-4 w-4" />
                                Activate
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            onClick={() => handleDeleteAd(ad.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Ad
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {Math.ceil(ads.length / pagination.limit) > 0 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-slate-500">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
            {Math.min(pagination.page * pagination.limit, ads.length)} of{" "}
            {ads.length} ads
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
              }
              disabled={pagination.page === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
              }
              disabled={pagination.page === Math.ceil(ads.length / pagination.limit)}
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
