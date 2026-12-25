"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  FileText,
  RefreshCw,
  Search,
  Filter,
  Plus,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

interface LedgerEntry {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  points_change: number;
  balance_after: number;
  source_type: "referral" | "learning" | "social" | "admin_adjustment" | "reward_redemption" | "expiry";
  description: string;
  reference_type: string | null;
  reference_id: number | null;
  created_at: string;
  expires_at: string | null;
}

export default function PointsLedgerPage() {
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [showManualAdjust, setShowManualAdjust] = useState(false);

  const fetchLedger = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        page: page.toString(),
        per_page: perPage.toString(),
        ...(sourceFilter !== "all" && { source_type: sourceFilter }),
      });
      
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/ledger?${params}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setLedger(result.data.data || []);
        setTotal(result.data.total || 0);
      } else {
        setError(result.message || "Failed to load ledger");
      }
    } catch (err) {
      console.error("Error fetching ledger:", err);
      setError((err as Error)?.message || "Failed to load ledger. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, [page, sourceFilter, perPage]);

  // Reset to page 1 when perPage changes — the [page, sourceFilter] effect handles re-fetch
  useEffect(() => {
    setPage(1);
  }, [perPage]);

  const filteredLedger = ledger.filter(
    (entry) =>
      entry.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.user_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getSourceBadge = (source: string) => {
    const styles: Record<string, string> = {
      referral: "bg-blue-100 text-blue-800",
      learning: "bg-green-100 text-green-800",
      social: "bg-purple-100 text-purple-800",
      admin_adjustment: "bg-orange-100 text-orange-800",
      reward_redemption: "bg-red-100 text-red-800",
      expiry: "bg-gray-100 text-gray-800",
    };
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[source] || "bg-gray-100 text-gray-800"}`}>
        {source.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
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
        <Button onClick={fetchLedger} variant="outline">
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
          <h1 className="text-3xl font-bold">Points Ledger</h1>
          <p className="text-muted-foreground mt-1">
            Complete history of all point transactions
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowManualAdjust(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Manual Adjustment
          </Button>
          <Button onClick={fetchLedger} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by user, description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                <SelectItem value="referral">Referral</SelectItem>
                <SelectItem value="learning">Learning</SelectItem>
                <SelectItem value="social">Social</SelectItem>
                <SelectItem value="admin_adjustment">Admin Adjustment</SelectItem>
                <SelectItem value="reward_redemption">Reward Redemption</SelectItem>
                <SelectItem value="expiry">Expiry</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Balance After</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLedger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No ledger entries found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLedger.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{entry.user_name}</p>
                          <p className="text-sm text-muted-foreground">{entry.user_email}</p>
                        </div>
                      </TableCell>
                      <TableCell>{entry.description}</TableCell>
                      <TableCell>{getSourceBadge(entry.source_type)}</TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center">
                          {entry.points_change > 0 ? (
                            <ArrowUp className="h-4 w-4 text-green-600 mr-1" />
                          ) : (
                            <ArrowDown className="h-4 w-4 text-red-600 mr-1" />
                          )}
                          <span className={entry.points_change > 0 ? "text-green-600" : "text-red-600"}>
                            {entry.points_change > 0 ? "+" : ""}
                            {entry.points_change}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{entry.balance_after}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {total > perPage && (
            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  Showing {filteredLedger.length} of {total} entries
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>Per page</span>
                  <Select value={perPage.toString()} onValueChange={(v) => setPerPage(Number(v))}>
                    <SelectTrigger className="w-[80px] h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={filteredLedger.length < perPage}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {showManualAdjust && (
        <Card>
          <CardHeader>
            <CardTitle>Manual Point Adjustment</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              Manually adjust points for a specific user. This action will be logged in the audit trail.
            </p>
            <div className="flex gap-2">
              <Input placeholder="User ID" className="w-32" />
              <Input placeholder="Points change (e.g., +100 or -50)" className="w-48" />
              <Input placeholder="Reason for adjustment" className="flex-1" />
              <Button onClick={() => setShowManualAdjust(false)} variant="outline">
                Cancel
              </Button>
              <Button>Submit Adjustment</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
