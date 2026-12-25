"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Users,
  Trophy,
  TrendingUp,
  Gift,
  Crown,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

interface OverviewData {
  total_points_issued: number;
  active_users_engaged: number;
  referral_registrations: number;
  referred_premium_users: number;
  premium_conversions?: number; // legacy API alias
  growth_stats: {
    daily_growth: number;
    weekly_growth: number;
    monthly_growth: number;
    today_points: number;
    yesterday_points: number;
    points_growth_rate: number | null;
  };
  top_referrers: Array<{
    id: number;
    name: string;
    referrals: number;
    points: number;
  }>;
  recent_activity: Array<{
    id: number;
    user: string;
    action: string;
    points: number;
    timestamp: string;
  }>;
}

export default function ReferralsOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch("/api/referrals/overview", {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setData(result.data);
      } else {
        setError(result.message || "Failed to load overview data");
      }
    } catch (err) {
      console.error("Error fetching overview:", err);
      setError((err as Error)?.message || "Failed to load overview data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const StatCard = ({
    title,
    value,
    icon: Icon,
    changePercent,
    detail,
    color = "blue",
  }: {
    title: string;
    value: number | string;
    icon: any;
    changePercent?: number | null;
    detail?: string;
    color?: "blue" | "green" | "purple" | "orange";
  }) => {
    const colorClasses = {
      blue: "bg-blue-500/10 text-blue-600",
      green: "bg-green-500/10 text-green-600",
      purple: "bg-purple-500/10 text-purple-600",
      orange: "bg-orange-500/10 text-orange-600",
    };

    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <p className="text-3xl font-bold mt-2">{value}</p>
              {changePercent !== undefined && changePercent !== null && (
                <div className="flex items-center mt-2 text-sm">
                  {changePercent >= 0 ? (
                    <ArrowUpRight className="h-4 w-4 text-green-600 mr-1" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-red-600 mr-1" />
                  )}
                  <span className={changePercent >= 0 ? "text-green-600" : "text-red-600"}>
                    {Math.abs(changePercent)}%
                  </span>
                  <span className="text-muted-foreground ml-1">vs yesterday</span>
                </div>
              )}
              {detail && (
                <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
              )}
            </div>
            <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
              <Icon className="h-6 w-6" />
            </div>
          </div>
        </CardContent>
      </Card>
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
        <Button onClick={fetchOverview} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Referrals Overview</h1>
          <p className="text-muted-foreground mt-1">
            Track your referral program performance and growth
          </p>
        </div>
        <Button onClick={fetchOverview} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Points Issued"
          value={data.total_points_issued.toLocaleString()}
          icon={Trophy}
          changePercent={data.growth_stats.points_growth_rate}
          detail={`Today: ${data.growth_stats.today_points.toLocaleString()} · Yesterday: ${data.growth_stats.yesterday_points.toLocaleString()}`}
          color="purple"
        />
        <StatCard
          title="Referred Students with Point Activity"
          value={data.active_users_engaged.toLocaleString()}
          icon={Users}
          detail="Distinct referred students earning points in the last 30 days"
          color="blue"
        />
        <StatCard
          title="Referral Registrations"
          value={data.referral_registrations.toLocaleString()}
          icon={Gift}
          detail={`${data.growth_stats.daily_growth} today · ${data.growth_stats.weekly_growth} in the last 7 days`}
          color="green"
        />
        <StatCard
          title="Referred Premium Users"
          value={data.referred_premium_users.toLocaleString()}
          icon={Crown}
          detail="Current Premium users among all referred students"
          color="orange"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Top Referrers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Top Referrers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.top_referrers.map((referrer, index) => (
                <div
                  key={referrer.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                        index === 0
                          ? "bg-yellow-500 text-white"
                          : index === 1
                          ? "bg-gray-400 text-white"
                          : index === 2
                          ? "bg-orange-600 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{referrer.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {referrer.referrals} referrals
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{referrer.points.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground">points</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.recent_activity.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div>
                    <p className="font-medium">{activity.user}</p>
                    <p className="text-sm text-muted-foreground">{activity.action}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">+{activity.points}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(activity.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
