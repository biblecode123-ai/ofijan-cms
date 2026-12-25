"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Share2,
  RefreshCw,
  Filter,
  Facebook,
  Twitter,
  MessageCircle,
  Linkedin,
  Instagram,
  CheckCircle,
  Clock,
  TrendingUp,
  Users,
  Award,
} from "lucide-react";

interface SocialShare {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  platform: "facebook" | "twitter" | "telegram" | "whatsapp" | "linkedin" | "instagram";
  share_type: "referral_link" | "achievement" | "content" | "custom";
  share_url: string;
  points_awarded: number;
  click_count: number;
  conversion_count: number;
  created_at: string;
}

interface SocialFollow {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  platform: "facebook" | "twitter" | "telegram" | "instagram" | "youtube";
  username: string;
  follow_status: "pending" | "verified" | "rejected";
  points_awarded: number;
  verified_at: string | null;
  created_at: string;
}

interface CampaignStats {
  total_shares: number;
  total_clicks: number;
  total_conversions: number;
  total_points_awarded: number;
  platform_breakdown: Record<string, { shares: number; clicks: number; conversions: number; points: number }>;
  share_type_breakdown: Record<string, { shares: number; clicks: number; conversions: number; points: number }>;
}

export default function SocialTrackingPage() {
  const [shares, setShares] = useState<SocialShare[]>([]);
  const [follows, setFollows] = useState<SocialFollow[]>([]);
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"shares" | "follows" | "stats">("stats");
  const [platformFilter, setPlatformFilter] = useState<string>("all");

  const fetchShares = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        type: "shares",
        ...(platformFilter !== "all" && { platform: platformFilter }),
      });
      
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/social?${params}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setShares(result.data.data || []);
      } else {
        setError(result.message || "Failed to load shares");
      }
    } catch (err) {        console.error("Error fetching shares:", err);
        setError((err as Error)?.message || "Failed to load shares. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchFollows = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        type: "follows",
        ...(platformFilter !== "all" && { platform: platformFilter }),
      });
      
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/social?${params}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setFollows(result.data.data || []);
      } else {
        setError(result.message || "Failed to load follows");
      }
    } catch (err) {        console.error("Error fetching follows:", err);
        setError((err as Error)?.message || "Failed to load follows. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch("/api/referrals/social?type=stats", {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setStats(result.data);
      } else {
        setError(result.message || "Failed to load stats");
      }
    } catch (err) {        console.error("Error fetching stats:", err);
        setError((err as Error)?.message || "Failed to load stats. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "shares") {
      fetchShares();
    } else if (activeTab === "follows") {
      fetchFollows();
    } else {
      fetchStats();
    }
  }, [activeTab, platformFilter]);

  const getPlatformIcon = (platform: string) => {
    const icons: Record<string, any> = {
      facebook: Facebook,
      twitter: Twitter,
      telegram: MessageCircle,
      whatsapp: MessageCircle,
      linkedin: Linkedin,
      instagram: Instagram,
      youtube: Award,
    };
    const Icon = icons[platform] || Share2;
    return <Icon className="h-4 w-4" />;
  };

  const getPlatformBadge = (platform: string) => {
    const styles: Record<string, string> = {
      facebook: "bg-blue-100 text-blue-800",
      twitter: "bg-sky-100 text-sky-800",
      telegram: "bg-blue-100 text-blue-800",
      whatsapp: "bg-green-100 text-green-800",
      linkedin: "bg-blue-100 text-blue-800",
      instagram: "bg-pink-100 text-pink-800",
      youtube: "bg-red-100 text-red-800",
    };
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[platform] || "bg-gray-100 text-gray-800"}`}>
        {getPlatformIcon(platform)}
        <span className="ml-1">{platform.charAt(0).toUpperCase() + platform.slice(1)}</span>
      </span>
    );
  };

  const getFollowStatusBadge = (status: string) => {
    const styles = {
      pending: "bg-yellow-100 text-yellow-800",
      verified: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
    };
    const icons = {
      pending: <Clock className="h-3 w-3 mr-1" />,
      verified: <CheckCircle className="h-3 w-3 mr-1" />,
      rejected: <CheckCircle className="h-3 w-3 mr-1" />,
    };
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles]}`}>
        {icons[status as keyof typeof icons]}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-500">{error}</p>
        <Button
          onClick={
            activeTab === "shares"
              ? fetchShares
              : activeTab === "follows"
              ? fetchFollows
              : fetchStats
          }
          variant="outline"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Social Tracking</h1>
          <p className="text-muted-foreground mt-1">
            Monitor social media shares, follows, and campaign performance
          </p>
        </div>
        <Button
          onClick={
            activeTab === "shares"
              ? fetchShares
              : activeTab === "follows"
              ? fetchFollows
              : fetchStats
          }
          variant="outline"
          size="sm"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="flex gap-2 mb-4">
        <Button
          variant={activeTab === "stats" ? "default" : "outline"}
          onClick={() => setActiveTab("stats")}
        >
          <TrendingUp className="h-4 w-4 mr-2" />
          Campaign Stats
        </Button>
        <Button
          variant={activeTab === "shares" ? "default" : "outline"}
          onClick={() => setActiveTab("shares")}
        >
          <Share2 className="h-4 w-4 mr-2" />
          Shares
        </Button>
        <Button
          variant={activeTab === "follows" ? "default" : "outline"}
          onClick={() => setActiveTab("follows")}
        >
          <Users className="h-4 w-4 mr-2" />
          Follows
        </Button>
      </div>

      {activeTab === "stats" && stats ? (
        <div className="grid gap-6 md:grid-cols-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Shares</p>
                  <p className="text-3xl font-bold mt-2">{stats.total_shares.toLocaleString()}</p>
                </div>
                <Share2 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Clicks</p>
                  <p className="text-3xl font-bold mt-2">{stats.total_clicks.toLocaleString()}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Conversions</p>
                  <p className="text-3xl font-bold mt-2">{stats.total_conversions.toLocaleString()}</p>
                </div>
                <Users className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Points Awarded</p>
                  <p className="text-3xl font-bold mt-2">{stats.total_points_awarded.toLocaleString()}</p>
                </div>
                <Award className="h-8 w-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : activeTab === "shares" ? (
        <Card>
          <CardContent className="p-6">
            <div className="flex gap-4 mb-6">
              <Select value={platformFilter} onValueChange={setPlatformFilter}>
                <SelectTrigger className="w-[180px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Platforms</SelectItem>
                  <SelectItem value="facebook">Facebook</SelectItem>
                  <SelectItem value="twitter">Twitter</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Share Type</TableHead>
                    <TableHead>Clicks</TableHead>
                    <TableHead>Conversions</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shares.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No shares found
                      </TableCell>
                    </TableRow>
                  ) : (
                    shares.map((share) => (
                      <TableRow key={share.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{share.user_name}</p>
                            <p className="text-sm text-muted-foreground">{share.user_email}</p>
                          </div>
                        </TableCell>
                        <TableCell>{getPlatformBadge(share.platform)}</TableCell>
                        <TableCell className="capitalize">{share.share_type.replace(/_/g, " ")}</TableCell>
                        <TableCell>{share.click_count}</TableCell>
                        <TableCell>{share.conversion_count}</TableCell>
                        <TableCell className="font-medium">+{share.points_awarded}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(share.created_at).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6">
            <div className="flex gap-4 mb-6">
              <Select value={platformFilter} onValueChange={setPlatformFilter}>
                <SelectTrigger className="w-[180px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Platforms</SelectItem>
                  <SelectItem value="facebook">Facebook</SelectItem>
                  <SelectItem value="twitter">Twitter</SelectItem>
                  <SelectItem value="telegram">Telegram</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="youtube">YouTube</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {follows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No follows found
                      </TableCell>
                    </TableRow>
                  ) : (
                    follows.map((follow) => (
                      <TableRow key={follow.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{follow.user_name}</p>
                            <p className="text-sm text-muted-foreground">{follow.user_email}</p>
                          </div>
                        </TableCell>
                        <TableCell>{getPlatformBadge(follow.platform)}</TableCell>
                        <TableCell className="font-mono text-sm">@{follow.username}</TableCell>
                        <TableCell>{getFollowStatusBadge(follow.follow_status)}</TableCell>
                        <TableCell className="font-medium">+{follow.points_awarded}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(follow.created_at).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
