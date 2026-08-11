"use client";

import React, { useEffect, useState } from "react";
import { leaderboardApi, userApi, type Leaderboard, type User } from "@/lib/api";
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
  Loader2,
  RefreshCw,
  Star,
  Zap,
  Target,
  Clock,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

type LeaderboardPeriod = "daily" | "weekly" | "monthly" | "yearly" | "lifetime";

export default function AdminLeaderboardPage() {
  const [leaderboardData, setLeaderboardData] = useState<Leaderboard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePeriod, setActivePeriod] = useState<LeaderboardPeriod>("daily");
  const [refreshing, setRefreshing] = useState(false);
  const [premiumUserIds, setPremiumUserIds] = useState<Set<number>>(new Set());
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

  const fetchPremiumUsers = async () => {
    try {
      // getAll() returns a paginated response ({ data: [...] }), so .filter()
      // would fail silently. getAllNoPagination() returns a flat array.
      const users = await userApi.getAllNoPagination();
      const userList = Array.isArray(users) ? users : (users as any)?.data || [];
      const premiumIds = new Set<number>(
        (userList as User[])
          .filter((u: User) => u.is_premium)
          .map((u: User) => Number(u.id))
      );
      setPremiumUserIds(premiumIds);
    } catch {
      // Non-critical — if fetch fails, show all leaderboard entries
    }
  };

  const fetchLeaderboard = async (period: LeaderboardPeriod) => {
    try {
      setLoading(true);
      setError(null);

      let data: Leaderboard[];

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
        case "yearly":
          data = await leaderboardApi.getYearly();
          break;
        case "lifetime":
          data = await leaderboardApi.getLifetime();
          break;
        default:
          data = await leaderboardApi.getLifetime();
      }

      // Normalize data to Leaderboard array
      let safeData: Leaderboard[] = Array.isArray(data) ? data : (data as any)?.data || [];
      if (!Array.isArray(safeData)) safeData = [];

      // Filter to only include premium users
      const filteredData = premiumUserIds.size > 0
        ? safeData.filter((entry: Leaderboard) => {
            const studentId = entry.student_id ?? entry.user_id;
            return studentId != null && premiumUserIds.has(Number(studentId));
          })
        : safeData;

      // Normalize: ensure rank is present
      const sorted = [...filteredData]
        .sort((a: Leaderboard, b: Leaderboard) => (b.score ?? 0) - (a.score ?? 0))
        .map((entry: Leaderboard, idx: number) => ({ ...entry, rank: idx + 1 }));

      setLeaderboardData(sorted);

    } catch (err: any) {
      console.error("Failed to fetch leaderboard:", err);
      setError(err.message || "Failed to load leaderboard");
      setLeaderboardData([]);
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchPremiumUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchLeaderboard(activePeriod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeriod, premiumUserIds]);

  useEffect(() => {
    // Initial fetch handled by activePeriod effect
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPremiumUsers();
    await fetchLeaderboard(activePeriod);
    setRefreshing(false);
  };

  const getUserName = (entry: Leaderboard) =>
    entry.student?.name || entry.user_name || `Student #${entry.student_id || entry.user_id}`;

  const getUserEmail = (entry: Leaderboard) =>
    entry.student?.email || entry.user_email || "";

  const getAccuracy = (entry: Leaderboard): number | null => {
    const correct = entry.correct_answers;
    const total = entry.total_questions;
    if (correct != null && total != null && total > 0) {
      return (correct / total) * 100;
    }
    if (entry.accuracy_rate != null) {
      return Number(entry.accuracy_rate);
    }
    return null;
  };

  const getCorrectDisplay = (entry: Leaderboard): string => {
    const correct = entry.correct_answers;
    const total = entry.total_questions;
    if (correct != null && total != null) {
      return `${correct}/${total}`;
    }
    return "—";
  };

  const getPeriodLabel = (period: LeaderboardPeriod) => {
    switch (period) {
      case "daily":
        return "Today's Winners";
      case "weekly":
        return "This Week's Champions";
      case "monthly":
        return "Monthly Top Performers";
      case "yearly":
        return "Yearly Leaders";
      case "lifetime":
        return "All-Time Legends";
      default:
        return "All-Time Legends";
    }
  };

  const getPeriodDescription = (period: LeaderboardPeriod) => {
    switch (period) {
      case "daily":
        return "Students who earned the most points from quizzes today";
      case "weekly":
        return "Top performers this week based on accumulated quiz points";
      case "monthly":
        return "Monthly champions with the highest quiz scores";
      case "yearly":
        return "Yearly top performers with highest accumulated scores";
      case "lifetime":
        return "All-time highest scorers across all quizzes";
      default:
        return "All-time highest scorers across all quizzes";
    }
  };

  // Stats cards — computed from actual filtered leaderboard data
  const computedAvgScore = leaderboardData.length > 0
    ? (leaderboardData.reduce((sum: number, e: Leaderboard) => sum + (Number(e.score) || 0), 0) / leaderboardData.length).toFixed(0)
    : "—";

  const computedAvgTimeSeconds = leaderboardData.length > 0
    ? leaderboardData.reduce((sum: number, e: Leaderboard) => sum + (Number(e.time_taken) || 0), 0) / leaderboardData.length
    : 0;

  const computedAvgTime = leaderboardData.length > 0 && computedAvgTimeSeconds > 0
    ? `${Math.round(computedAvgTimeSeconds / 60)}m`
    : "—";

  // Calculate average accuracy
  const validAccuracyEntries = leaderboardData.filter((e: Leaderboard) => e.accuracy_rate != null || (e.correct_answers != null && e.total_questions != null));
  const computedAvgAccuracy = validAccuracyEntries.length > 0
    ? (validAccuracyEntries.reduce((sum: number, e: Leaderboard) => {
        const accuracy = e.accuracy_rate != null 
          ? Number(e.accuracy_rate) 
          : (e.total_questions! > 0 ? (e.correct_answers! / e.total_questions!) * 100 : 0);
        return sum + (Number(accuracy) || 0);
      }, 0) / validAccuracyEntries.length).toFixed(0)
    : "—";

  // Get top score
  const topScore = leaderboardData.length > 0
    ? Math.max(...leaderboardData.map((e: Leaderboard) => Number(e.score) || 0)).toLocaleString()
    : "—";

  const statsCards = [
    {
      label: "Premium Entries",
      value: leaderboardData.length > 0 ? leaderboardData.length : "—",
      icon: <Target className="h-5 w-5 text-blue-500" />,
      bg: "bg-blue-50 border-blue-100",
    },
    {
      label: "Top Score",
      value: topScore,
      icon: <Trophy className="h-5 w-5 text-yellow-500" />,
      bg: "bg-yellow-50 border-yellow-100",
    },
    {
      label: "Avg Accuracy",
      value: computedAvgAccuracy !== "—" ? `${computedAvgAccuracy}%` : "—",
      icon: <Target className="h-5 w-5 text-green-500" />,
      bg: "bg-green-50 border-green-100",
    },
    {
      label: "Avg Time",
      value: computedAvgTime,
      icon: <Clock className="h-5 w-5 text-orange-500" />,
      bg: "bg-orange-50 border-orange-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">🏆 Leaderboard</h1>
          <p className="text-muted-foreground mt-1">
            Track quiz performance — premium users ranked by points earned from correct answers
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
        {statsCards.map((s, i) => (
          <Card key={i} className={cn("border", s.bg)}>
            <CardContent className="flex items-center gap-3 p-4">
              {s.icon}
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Period Tabs */}
      <Tabs
        defaultValue="daily"
        value={activePeriod}
        onValueChange={(value: string) => setActivePeriod(value as LeaderboardPeriod)}
        className="w-full"
      >
        <div className="w-full overflow-x-auto pb-1">
        <TabsList className="inline-flex w-max min-w-full sm:min-w-0 gap-1">
          <TabsTrigger value="daily" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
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
          <TabsTrigger value="yearly" className="flex items-center gap-2">
            <Trophy className="h-4 w-4" />
            <span className="hidden sm:inline">Yearly</span>
          </TabsTrigger>
          <TabsTrigger value="lifetime" className="flex items-center gap-2">
            <Crown className="h-4 w-4" />
            <span className="hidden sm:inline">Lifetime</span>
          </TabsTrigger>
        </TabsList>
        </div>

        {(["daily", "weekly", "monthly", "yearly", "lifetime"] as LeaderboardPeriod[]).map((period) => (
          <TabsContent key={period} value={period} className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  {getPeriodLabel(period)}
                </CardTitle>
                <CardDescription>{getPeriodDescription(period)}</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : error ? (
                  <div className="py-12 text-center">
                    <p className="text-red-500">{error}</p>
                  </div>
                ) : leaderboardData.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Trophy className="h-12 w-12 text-slate-300 mb-4" />
                    <p className="text-muted-foreground">No premium user results for this period yet</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Only premium students who completed quizzes appear on the leaderboard
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Top 3 Podium */}
                    {leaderboardData.length >= 3 && (
                    <div className="overflow-x-auto pb-2">
                    <div className="flex justify-center items-end gap-3 sm:gap-6 mb-8 pt-4 min-w-[360px]">
                        {/* 2nd Place */}
                        <PodiumCard
                          entry={leaderboardData[1]}
                          place={2}
                          getUserName={getUserName}
                          color="gray"
                        />
                        {/* 1st Place */}
                        <PodiumCard
                          entry={leaderboardData[0]}
                          place={1}
                          getUserName={getUserName}
                          color="yellow"
                        />
                        {/* 3rd Place */}
                        <PodiumCard
                          entry={leaderboardData[2]}
                          place={3}
                          getUserName={getUserName}
                          color="amber"
                        />
                      </div>
                    </div>
                    )}

                    {/* Full Table */}
                    <div className="border rounded-lg overflow-hidden">
                      <table className="w-full text-sm min-w-[760px]">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left p-3 font-medium">Rank</th>
                            <th className="text-left p-3 font-medium">Student</th>
                            <th className="text-right p-3 font-medium">Points</th>
                            <th className="text-right p-3 font-medium hidden sm:table-cell">Correct</th>
                            <th className="text-right p-3 font-medium hidden md:table-cell">Accuracy</th>
                            <th className="text-right p-3 font-medium hidden md:table-cell">Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {leaderboardData
                            .slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit)
                            .map((entry: Leaderboard, idx: number) => (
                            <tr
                              key={entry.id || idx}
                              className={cn(
                                "border-t transition-colors",
                                entry.rank <= 3
                                  ? "bg-yellow-50/50 hover:bg-yellow-50"
                                  : "hover:bg-muted/30"
                              )}
                            >
                              <td className="p-3">
                                <div className="flex items-center gap-1">
                                  {entry.rank === 1 && <Crown className="h-4 w-4 text-yellow-500" />}
                                  {entry.rank === 2 && <Medal className="h-4 w-4 text-gray-400" />}
                                  {entry.rank === 3 && <Medal className="h-4 w-4 text-amber-600" />}
                                  {entry.rank > 3 && (
                                    <span className="text-muted-foreground ml-1">#{entry.rank}</span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3">
                                <div>
                                  <div className="flex items-center gap-1">
                                    <p className="font-medium truncate max-w-[150px]">
                                      {getUserName(entry)}
                                    </p>
                                    <Badge variant="outline" className="text-[10px] px-1 py-0 border-yellow-400 text-yellow-700 bg-yellow-50">
                                      <ShieldCheck className="h-3 w-3 mr-0.5" />
                                      PRO
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground truncate max-w-[150px]">
                                    {getUserEmail(entry)}
                                  </p>
                                </div>
                              </td>
                              <td className="p-3 text-right">
                                <Badge
                                  className={cn(
                                    entry.rank === 1
                                      ? "bg-yellow-100 text-yellow-800"
                                      : entry.rank === 2
                                      ? "bg-gray-100 text-gray-800"
                                      : entry.rank === 3
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-800"
                                  )}
                                >
                                  {Number(entry.score || 0).toLocaleString()} pts
                                </Badge>
                              </td>
                              <td className="p-3 text-right hidden sm:table-cell text-muted-foreground">
                                {entry.correct_answers ?? "—"}/{entry.total_questions ?? "—"}
                              </td>
                              <td className="p-3 text-right hidden md:table-cell">
                                {entry.accuracy_rate != null ? (
                                  <span
                                    className={cn(
                                      "font-medium",
                                      Number(entry.accuracy_rate) >= 80
                                        ? "text-green-600"
                                        : Number(entry.accuracy_rate) >= 60
                                        ? "text-yellow-600"
                                        : "text-red-600"
                                    )}
                                  >
                                    {Number(entry.accuracy_rate).toFixed(0)}%
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="p-3 text-right hidden md:table-cell text-muted-foreground">
                                {entry.time_taken_formatted || (entry.time_taken ? formatTime(entry.time_taken) : "—")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    {Math.ceil(leaderboardData.length / pagination.limit) > 0 && (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4 px-2">
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                          {Math.min(pagination.page * pagination.limit, leaderboardData.length)} of{" "}
                          {leaderboardData.length} entries
                        </p>
                        <div className="flex gap-2 self-end sm:self-auto">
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
                            disabled={pagination.page === Math.ceil(leaderboardData.length / pagination.limit)}
                          >
                            Next <ChevronRight className="h-4 w-4 ml-1" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

// Podium component
function PodiumCard({
  entry,
  place,
  getUserName,
  color,
}: {
  entry: Leaderboard;
  place: number;
  getUserName: (e: Leaderboard) => string;
  color: "yellow" | "gray" | "amber";
}) {
  const sizes = {
    1: { circle: "w-20 h-20", text: "text-sm font-bold", height: "h-24" },
    2: { circle: "w-16 h-16", text: "text-sm font-medium", height: "h-16" },
    3: { circle: "w-16 h-16", text: "text-sm font-medium", height: "h-12" },
  }[place]!;

  const colors = {
    yellow: { border: "border-yellow-400", bg: "bg-yellow-50", bar: "bg-yellow-400", text: "text-yellow-800" },
    gray: { border: "border-gray-300", bg: "bg-gray-50", bar: "bg-gray-300", text: "text-gray-700" },
    amber: { border: "border-amber-400", bg: "bg-amber-50", bar: "bg-amber-400", text: "text-amber-800" },
  }[color];

  const placeLabel = place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉";

  return (
    <div className="flex flex-col items-center" style={{ order: place === 1 ? 0 : place === 2 ? -1 : 1 }}>
      <div
        className={cn(
          sizes.circle,
          "rounded-full border-4 flex items-center justify-center mb-2 shadow-md",
          colors.border,
          colors.bg
        )}
      >
        {place === 1 ? (
          <Crown className="h-8 w-8 text-yellow-500" />
        ) : (
          <span className="text-2xl">{placeLabel}</span>
        )}
      </div>
      <p className={cn(sizes.text, "text-center truncate max-w-[100px]")}>
        {getUserName(entry)}
      </p>
      <Badge className={cn("mt-1", `bg-${color}-100`, colors.text)}>
        {Number(entry.score || 0).toLocaleString()} pts
      </Badge>
      {entry.accuracy_rate != null && (
        <p className="text-xs text-muted-foreground mt-1">
          {Number(entry.accuracy_rate).toFixed(0)}% accuracy
        </p>
      )}
      {/* Podium bar */}
      <div className={cn("w-20 rounded-t-lg mt-2", sizes.height, colors.bar)} />
    </div>
  );
}

// Helper
function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
