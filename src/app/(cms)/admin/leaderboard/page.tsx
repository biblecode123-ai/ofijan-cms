"use client";

import React, { useEffect, useState } from "react";
import { leaderboardApi, type Leaderboard } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Trophy, 
  Medal, 
  Crown, 
  TrendingUp, 
  Calendar, 
  Users,
  Loader2,
  RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";

type LeaderboardPeriod = "daily" | "weekly" | "monthly" | "all";

interface LeaderboardEntry extends Leaderboard {
  user_name?: string;
  user_email?: string;
}

export default function AdminLeaderboardPage() {
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePeriod, setActivePeriod] = useState<LeaderboardPeriod>("weekly");
  const [refreshing, setRefreshing] = useState(false);

  const fetchLeaderboard = async (period: LeaderboardPeriod) => {
    try {
      setLoading(true);
      setError(null);
      
      let data: LeaderboardEntry[];
      
      switch (period) {
        case "daily":
          data = await leaderboardApi.getDaily();
          break;
        case "weekly":
          data = await leaderboardApi.getWeekly();
          break;
        case "monthly":
          data = await leaderboardApi.getMonthly();
          break;
        default:
          data = await leaderboardApi.getAll();
      }
      
      // Sort by rank
      data.sort((a, b) => a.rank - b.rank);
      
      setLeaderboardData(data);
    } catch (err: any) {
      console.error("Failed to fetch leaderboard:", err);
      setError(err.message || "Failed to load leaderboard");
      setLeaderboardData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard(activePeriod);
  }, [activePeriod]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchLeaderboard(activePeriod);
    setRefreshing(false);
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-5 w-5 text-yellow-500" />;
      case 2:
        return <Medal className="h-5 w-5 text-gray-400" />;
      case 3:
        return <Medal className="h-5 w-5 text-amber-600" />;
      default:
        return <span className="text-sm font-medium text-slate-600">#{rank}</span>;
    }
  };

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case 2:
        return "bg-gray-100 text-gray-800 border-gray-300";
      case 3:
        return "bg-amber-100 text-amber-800 border-amber-300";
      default:
        return "bg-slate-100 text-slate-800 border-slate-300";
    }
  };

  const getPeriodLabel = (period: LeaderboardPeriod) => {
    switch (period) {
      case "daily":
        return "Today's Top Performers";
      case "weekly":
        return "This Week's Top Performers";
      case "monthly":
        return "This Month's Top Performers";
      default:
        return "All Time Leaderboard";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Leaderboard</h1>
          <p className="text-slate-500 mt-1">
            Track student performance and rankings across different time periods
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh}
          disabled={refreshing}
        >
          {refreshing ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Refresh
        </Button>
      </div>

      {/* Period Tabs */}
      <Tabs 
        defaultValue="weekly" 
        value={activePeriod}
        onValueChange={(value: string) => setActivePeriod(value as LeaderboardPeriod)}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-4 lg:w-[500px]">
          <TabsTrigger value="daily" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span className="hidden sm:inline">Daily</span>
          </TabsTrigger>
          <TabsTrigger value="weekly" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span className="hidden sm:inline">Weekly</span>
          </TabsTrigger>
          <TabsTrigger value="monthly" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span className="hidden sm:inline">Monthly</span>
          </TabsTrigger>
          <TabsTrigger value="all" className="flex items-center gap-2">
            <Trophy className="h-4 w-4" />
            <span className="hidden sm:inline">All Time</span>
          </TabsTrigger>
        </TabsList>

        {/* Daily Leaderboard */}
        <TabsContent value="daily" className="mt-6">
          <LeaderboardContent
            title={getPeriodLabel("daily")}
            data={leaderboardData}
            loading={loading}
            error={error}
            getRankIcon={getRankIcon}
            getRankBadge={getRankBadge}
          />
        </TabsContent>

        {/* Weekly Leaderboard */}
        <TabsContent value="weekly" className="mt-6">
          <LeaderboardContent
            title={getPeriodLabel("weekly")}
            data={leaderboardData}
            loading={loading}
            error={error}
            getRankIcon={getRankIcon}
            getRankBadge={getRankBadge}
          />
        </TabsContent>

        {/* Monthly Leaderboard */}
        <TabsContent value="monthly" className="mt-6">
          <LeaderboardContent
            title={getPeriodLabel("monthly")}
            data={leaderboardData}
            loading={loading}
            error={error}
            getRankIcon={getRankIcon}
            getRankBadge={getRankBadge}
          />
        </TabsContent>

        {/* All Time Leaderboard */}
        <TabsContent value="all" className="mt-6">
          <LeaderboardContent
            title={getPeriodLabel("all")}
            data={leaderboardData}
            loading={loading}
            error={error}
            getRankIcon={getRankIcon}
            getRankBadge={getRankBadge}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Separate component for leaderboard content to reduce re-renders
function LeaderboardContent({
  title,
  data,
  loading,
  error,
  getRankIcon,
  getRankBadge,
}: {
  title: string;
  data: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  getRankIcon: (rank: number) => React.ReactNode;
  getRankBadge: (rank: number) => string;
}) {
  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-red-500">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Trophy className="h-12 w-12 text-slate-300 mb-4" />
          <p className="text-slate-500">No leaderboard data available for this period</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500" />
          {title}
        </CardTitle>
        <CardDescription>
          Showing {data.length} {data.length === 1 ? "student" : "students"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Top 3 Podium */}
        {data.length >= 3 && (
          <div className="flex justify-center items-end gap-4 mb-8">
            {/* Second Place */}
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-gray-100 border-4 border-gray-300 flex items-center justify-center mb-2">
                <span className="text-xl font-bold text-gray-600">2</span>
              </div>
              <p className="text-sm font-medium text-slate-700">
                {data[1]?.user_name || `User #${data[1]?.user_id}`}
              </p>
              <Badge variant="outline" className="mt-1">
                {data[1]?.score?.toLocaleString()} pts
              </Badge>
            </div>
            
            {/* First Place */}
            <div className="flex flex-col items-center">
              <div className="w-20 h-20 rounded-full bg-yellow-50 border-4 border-yellow-400 flex items-center justify-center mb-2 shadow-lg">
                <Crown className="h-8 w-8 text-yellow-500" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {data[0]?.user_name || `User #${data[0]?.user_id}`}
              </p>
              <Badge className="mt-1 bg-yellow-100 text-yellow-800 border-yellow-300">
                {data[0]?.score?.toLocaleString()} pts
              </Badge>
            </div>
            
            {/* Third Place */}
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-amber-50 border-4 border-amber-300 flex items-center justify-center mb-2">
                <span className="text-xl font-bold text-amber-600">3</span>
              </div>
              <p className="text-sm font-medium text-slate-700">
                {data[2]?.user_name || `User #${data[2]?.user_id}`}
              </p>
              <Badge variant="outline" className="mt-1">
                {data[2]?.score?.toLocaleString()} pts
              </Badge>
            </div>
          </div>
        )}

        {/* Full Leaderboard Table */}
        <div className="space-y-2">
          {data.map((entry, index) => (
            <div
              key={entry.id || index}
              className={cn(
                "flex items-center gap-4 p-3 rounded-lg transition-colors",
                entry.rank <= 3 ? "bg-slate-50" : "hover:bg-slate-50"
              )}
            >
              {/* Rank */}
              <div className="w-10 flex justify-center">
                {getRankIcon(entry.rank)}
              </div>
              
              {/* User Info */}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 truncate">
                  {entry.user_name || `User #${entry.user_id}`}
                </p>
                {entry.user_email && (
                  <p className="text-sm text-slate-500 truncate">{entry.user_email}</p>
                )}
              </div>
              
              {/* Score */}
              <div className="text-right">
                <Badge className={getRankBadge(entry.rank)}>
                  {entry.score?.toLocaleString()} pts
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
