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
  Crown,
  RefreshCw,
  Search,
  Filter,
  Plus,
  CheckCircle,
  XCircle,
  Calendar,
} from "lucide-react";

interface PremiumUser {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  is_premium: boolean;
  subscription_type: "trial" | "monthly" | "yearly" | "lifetime" | "points_unlocked" | null;
  start_date: string | null;
  end_date: string | null;
  auto_renew: boolean;
  points_used_for_unlock: number;
  unlock_threshold: number;
  created_at: string;
}

export default function PremiumControlPage() {
  const [users, setUsers] = useState<PremiumUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [subscriptionFilter, setSubscriptionFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
        ...(statusFilter !== "all" && { is_premium: statusFilter }),
        ...(subscriptionFilter !== "all" && { subscription_type: subscriptionFilter }),
      });
      
      const response = await fetch(`/api/referrals/premium?${params}`);
      const result = await response.json();
      
      if (result.success) {
        setUsers(result.data.data || []);
        setTotal(result.data.total || 0);
      } else {
        setError(result.message || "Failed to load premium users");
      }
    } catch (err) {
      console.error("Error fetching premium users:", err);
      setError("Failed to load premium users. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const assignPremium = async (userId: number, subscriptionType: string) => {
    try {
      const response = await fetch("/api/referrals/premium", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, subscription_type: subscriptionType }),
      });
      
      if (response.ok) {
        fetchUsers();
        setShowAssignModal(false);
      }
    } catch (err) {
      console.error("Error assigning premium:", err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, statusFilter, subscriptionFilter]);

  const filteredUsers = users.filter(
    (user) =>
      user.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.user_email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (isPremium: boolean) => {
    return (
      <span
        className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
          isPremium ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
        }`}
      >
        {isPremium ? (
          <>
            <CheckCircle className="h-3 w-3 mr-1" />
            Premium
          </>
        ) : (
          <>
            <XCircle className="h-3 w-3 mr-1" />
            Free
          </>
        )}
      </span>
    );
  };

  const getSubscriptionBadge = (type: string | null) => {
    if (!type) return <span className="text-muted-foreground">-</span>;
    
    const styles: Record<string, string> = {
      trial: "bg-blue-100 text-blue-800",
      monthly: "bg-purple-100 text-purple-800",
      yearly: "bg-green-100 text-green-800",
      lifetime: "bg-yellow-100 text-yellow-800",
      points_unlocked: "bg-orange-100 text-orange-800",
    };
    
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[type]}`}>
        {type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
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
        <Button onClick={fetchUsers} variant="outline">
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
          <h1 className="text-3xl font-bold">Premium Control</h1>
          <p className="text-muted-foreground mt-1">
            Manage premium subscriptions and auto-unlock rules
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowAssignModal(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Assign Premium
          </Button>
          <Button onClick={fetchUsers} variant="outline" size="sm">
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
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="true">Premium</SelectItem>
                <SelectItem value="false">Free</SelectItem>
              </SelectContent>
            </Select>
            <Select value={subscriptionFilter} onValueChange={setSubscriptionFilter}>
              <SelectTrigger className="w-[180px]">
                <Crown className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Subscription" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
                <SelectItem value="lifetime">Lifetime</SelectItem>
                <SelectItem value="points_unlocked">Points Unlocked</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Points Progress</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Auto Renew</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{user.user_name}</p>
                          <p className="text-sm text-muted-foreground">{user.user_email}</p>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(user.is_premium)}</TableCell>
                      <TableCell>{getSubscriptionBadge(user.subscription_type)}</TableCell>
                      <TableCell>
                        {user.subscription_type === "points_unlocked" ? (
                          <div className="w-full">
                            <div className="flex justify-between text-sm mb-1">
                              <span>{user.points_used_for_unlock}</span>
                              <span>{user.unlock_threshold}</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-orange-600 h-2 rounded-full"
                                style={{
                                  width: `${(user.points_used_for_unlock / user.unlock_threshold) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {user.start_date && user.end_date ? (
                          <div className="text-sm">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(user.start_date).toLocaleDateString()}
                            </div>
                            <div className="text-muted-foreground">
                              to {new Date(user.end_date).toLocaleDateString()}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {user.auto_renew ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-gray-400" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {total > 20 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Showing {filteredUsers.length} of {total} users
              </p>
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
                  disabled={filteredUsers.length < 20}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {showAssignModal && (
        <Card>
          <CardHeader>
            <CardTitle>Assign Premium Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">User ID</label>
                <Input placeholder="Enter user ID" />
              </div>
              <div>
                <label className="text-sm font-medium">Subscription Type</label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Select subscription type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trial">Trial</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                    <SelectItem value="lifetime">Lifetime</SelectItem>
                    <SelectItem value="points_unlocked">Points Unlocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button onClick={() => setShowAssignModal(false)} variant="outline">
                  Cancel
                </Button>
                <Button>Assign Premium</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
