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
  Trophy,
  RefreshCw,
  Medal,
  Award,
  Star,
  TrendingUp,
} from "lucide-react";

interface LeaderboardEntry {
  rank: number;
  user_id: number;
  user_name: string;
  user_email: string;
  points: number;
  avatar: string | null;
}

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<string>("all_time");
  const [limit, setLimit] = useState<string>("50");

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/leaderboard?period=${period}&limit=${limit}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setLeaderboard(result.data.data || []);
      } else {
        setError(result.message || "Failed to load leaderboard");
      }
    } catch (err) {
      console.error("Error fetching leaderboard:", err);
      setError((err as Error)?.message || "Failed to load leaderboard. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [period, limit]);

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Award className="h-5 w-5 text-orange-600" />;
    return <span className="text-muted-foreground font-medium">#{rank}</span>;
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return "bg-yellow-100 text-yellow-800 border-yellow-300";
    if (rank === 2) return "bg-gray-100 text-gray-800 border-gray-300";
    if (rank === 3) return "bg-orange-100 text-orange-800 border-orange-300";
    return "bg-muted";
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
        <Button onClick={fetchLeaderboard} variant="outline">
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
          <h1 className="text-3xl font-bold">Leaderboard</h1>
          <p className="text-muted-foreground mt-1">
            Track top performers and rankings
          </p>
        </div>
        <Button onClick={fetchLeaderboard} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex gap-4 mb-6">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[180px]">
                <TrendingUp className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Time period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="all_time">All Time</SelectItem>
              </SelectContent>
            </Select>
            <Select value={limit} onValueChange={setLimit}>
              <SelectTrigger className="w-[120px]">
                <SelectValue placeholder="Show" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">Top 10</SelectItem>
                <SelectItem value="25">Top 25</SelectItem>
                <SelectItem value="50">Top 50</SelectItem>
                <SelectItem value="100">Top 100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                  <TableHead className="text-right">Achievements</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      No leaderboard data available
                    </TableCell>
                  </TableRow>
                ) : (
                  leaderboard.map((entry) => (
                    <TableRow key={entry.user_id}>
                      <TableCell>
                        <div className="flex items-center justify-center">
                          {getRankIcon(entry.rank)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${getRankBadge(entry.rank)} border-2`}
                          >
                            {entry.user_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium">{entry.user_name}</p>
                            <p className="text-sm text-muted-foreground">{entry.user_email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Star className="h-4 w-4 text-yellow-500" />
                          <span className="font-bold text-lg">{entry.points.toLocaleString()}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {entry.rank === 1 && (
                            <>
                              <Trophy className="h-4 w-4 text-yellow-500" />
                              <span className="text-xs text-muted-foreground">Champion</span>
                            </>
                          )}
                          {entry.rank <= 3 && entry.rank > 1 && (
                            <>
                              <Medal className="h-4 w-4 text-gray-400" />
                              <span className="text-xs text-muted-foreground">Top 3</span>
                            </>
                          )}
                          {entry.rank <= 10 && entry.rank > 3 && (
                            <>
                              <Award className="h-4 w-4 text-orange-600" />
                              <span className="text-xs text-muted-foreground">Top 10</span>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 text-center text-sm text-muted-foreground">
            Showing {leaderboard.length} users for {period.replace(/_/g, " ")} rankings
          </div>
        </CardContent>
      </Card>

      {/* Top 3 Highlight */}
      {leaderboard.length >= 3 && (
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="border-orange-200 bg-orange-50/50">
            <CardContent className="p-6 text-center">
              <div className="text-4xl mb-2">🥈</div>
              <div className="font-bold text-lg">{leaderboard[1]?.user_name}</div>
              <div className="text-2xl font-bold text-orange-600 mt-2">
                {leaderboard[1]?.points.toLocaleString()} pts
              </div>
            </CardContent>
          </Card>
          <Card className="border-yellow-200 bg-yellow-50/50">
            <CardContent className="p-6 text-center">
              <div className="text-4xl mb-2">🥇</div>
              <div className="font-bold text-lg">{leaderboard[0]?.user_name}</div>
              <div className="text-2xl font-bold text-yellow-600 mt-2">
                {leaderboard[0]?.points.toLocaleString()} pts
              </div>
            </CardContent>
          </Card>
          <Card className="border-orange-300 bg-orange-100/50">
            <CardContent className="p-6 text-center">
              <div className="text-4xl mb-2">🥉</div>
              <div className="font-bold text-lg">{leaderboard[2]?.user_name}</div>
              <div className="text-2xl font-bold text-orange-700 mt-2">
                {leaderboard[2]?.points.toLocaleString()} pts
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
