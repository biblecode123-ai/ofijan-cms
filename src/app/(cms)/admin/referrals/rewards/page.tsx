"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Gift,
  RefreshCw,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Clock,
  XCircle,
} from "lucide-react";

interface Reward {
  id: number;
  name: string;
  description: string;
  reward_type: "premium_access" | "badge" | "coupon" | "custom";
  points_required: number;
  value: string;
  is_active: boolean;
  stock: number | null;
  expiry_date: string | null;
  image_url: string | null;
  created_at: string;
}

interface Redemption {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  reward_id: number;
  reward_name: string;
  points_spent: number;
  status: "pending" | "approved" | "delivered" | "cancelled";
  coupon_code: string | null;
  delivery_details: any;
  redeemed_at: string;
  processed_at: string | null;
}

export default function RewardsPage() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"rewards" | "redemptions">("rewards");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingReward, setEditingReward] = useState<Reward | null>(null);

  const fetchRewards = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/rewards?type=rewards`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setRewards(result.data.data || []);
      } else {
        setError(result.message || "Failed to load rewards");
      }
    } catch (err) {        console.error("Error fetching rewards:", err);
        setError((err as Error)?.message || "Failed to load rewards. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchRedemptions = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/rewards?type=redemptions`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      const result = await response.json();
      
      if (result.success) {
        setRedemptions(result.data.data || []);
      } else {
        setError(result.message || "Failed to load redemptions");
      }
    } catch (err) {        console.error("Error fetching redemptions:", err);
        setError((err as Error)?.message || "Failed to load redemptions. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "rewards") {
      fetchRewards();
    } else {
      fetchRedemptions();
    }
  }, [activeTab]);

  const createReward = async (rewardData: Partial<Reward>) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch("/api/referrals/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(rewardData),
      });
      
      if (response.ok) {
        fetchRewards();
        setShowCreateModal(false);
      }
    } catch (err) {
      console.error("Error creating reward:", err);
    }
  };

  const updateReward = async (id: number, rewardData: Partial<Reward>) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/rewards?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, ...rewardData }),
      });
      
      if (response.ok) {
        fetchRewards();
        setEditingReward(null);
      }
    } catch (err) {
      console.error("Error updating reward:", err);
    }
  };

  const deleteReward = async (id: number) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Your admin session has expired. Please sign in again.");
        return;
      }
      const response = await fetch(`/api/referrals/rewards?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (response.ok) {
        fetchRewards();
      }
    } catch (err) {
      console.error("Error deleting reward:", err);
    }
  };

  const getRewardTypeBadge = (type: string) => {
    const styles: Record<string, string> = {
      premium_access: "bg-purple-100 text-purple-800",
      badge: "bg-yellow-100 text-yellow-800",
      coupon: "bg-green-100 text-green-800",
      custom: "bg-blue-100 text-blue-800",
    };
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[type]}`}>
        {type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
      </span>
    );
  };

  const getRedemptionStatusBadge = (status: string) => {
    const styles = {
      pending: "bg-yellow-100 text-yellow-800",
      approved: "bg-blue-100 text-blue-800",
      delivered: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    };
    const icons = {
      pending: <Clock className="h-3 w-3 mr-1" />,
      approved: <CheckCircle className="h-3 w-3 mr-1" />,
      delivered: <CheckCircle className="h-3 w-3 mr-1" />,
      cancelled: <XCircle className="h-3 w-3 mr-1" />,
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
        <Button onClick={activeTab === "rewards" ? fetchRewards : fetchRedemptions} variant="outline">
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
          <h1 className="text-3xl font-bold">Rewards</h1>
          <p className="text-muted-foreground mt-1">
            Create and manage rewards for point redemption
          </p>
        </div>
        <div className="flex gap-2">
          {activeTab === "rewards" && (
            <Button onClick={() => setShowCreateModal(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Create Reward
            </Button>
          )}
          <Button onClick={activeTab === "rewards" ? fetchRewards : fetchRedemptions} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <Button
          variant={activeTab === "rewards" ? "default" : "outline"}
          onClick={() => setActiveTab("rewards")}
        >
          <Gift className="h-4 w-4 mr-2" />
          Rewards
        </Button>
        <Button
          variant={activeTab === "redemptions" ? "default" : "outline"}
          onClick={() => setActiveTab("redemptions")}
        >
          <CheckCircle className="h-4 w-4 mr-2" />
          Redemptions
        </Button>
      </div>

      {activeTab === "rewards" ? (
        <Card>
          <CardContent className="p-6">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Points Required</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rewards.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No rewards found
                      </TableCell>
                    </TableRow>
                  ) : (
                    rewards.map((reward) => (
                      <TableRow key={reward.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{reward.name}</p>
                            <p className="text-sm text-muted-foreground">{reward.description}</p>
                          </div>
                        </TableCell>
                        <TableCell>{getRewardTypeBadge(reward.reward_type)}</TableCell>
                        <TableCell className="font-medium">{reward.points_required.toLocaleString()} pts</TableCell>
                        <TableCell>
                          {reward.stock !== null ? (
                            <span className={reward.stock <= 10 ? "text-red-600 font-medium" : ""}>
                              {reward.stock} remaining
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Unlimited</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {reward.is_active ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              Inactive
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => setEditingReward(reward)}>
                              <Edit className="h-3 w-3 mr-1" />
                              Edit
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteReward(reward.id)}>
                              <Trash2 className="h-3 w-3 mr-1" />
                              Delete
                            </Button>
                          </div>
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
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Reward</TableHead>
                    <TableHead>Points Spent</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Redeemed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {redemptions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No redemptions found
                      </TableCell>
                    </TableRow>
                  ) : (
                    redemptions.map((redemption) => (
                      <TableRow key={redemption.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{redemption.user_name}</p>
                            <p className="text-sm text-muted-foreground">{redemption.user_email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{redemption.reward_name}</p>
                            {redemption.coupon_code && (
                              <code className="text-xs bg-muted px-1 rounded">{redemption.coupon_code}</code>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{redemption.points_spent.toLocaleString()} pts</TableCell>
                        <TableCell>{getRedemptionStatusBadge(redemption.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(redemption.redeemed_at).toLocaleString()}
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

      {showCreateModal && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Reward</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label>Reward Name</Label>
                <Input placeholder="e.g., Premium Access - 1 Month" />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea placeholder="Describe the reward..." />
              </div>
              <div>
                <Label>Reward Type</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="premium_access">Premium Access</SelectItem>
                    <SelectItem value="badge">Badge</SelectItem>
                    <SelectItem value="coupon">Coupon</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Points Required</Label>
                <Input type="number" placeholder="5000" />
              </div>
              <div>
                <Label>Value</Label>
                <Input placeholder="e.g., 30 days, SAVE50, badge_id" />
              </div>
              <div>
                <Label>Stock (optional)</Label>
                <Input type="number" placeholder="Leave empty for unlimited" />
              </div>
              <div className="flex gap-2 justify-end">
                <Button onClick={() => setShowCreateModal(false)} variant="outline">
                  Cancel
                </Button>
                <Button onClick={() => createReward({})}>Create Reward</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {editingReward && (
        <Card>
          <CardHeader>
            <CardTitle>Edit Reward: {editingReward.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label>Reward Name</Label>
                <Input defaultValue={editingReward.name} />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea defaultValue={editingReward.description} />
              </div>
              <div>
                <Label>Points Required</Label>
                <Input type="number" defaultValue={editingReward.points_required} />
              </div>
              <div className="flex gap-2 justify-end">
                <Button onClick={() => setEditingReward(null)} variant="outline">
                  Cancel
                </Button>
                <Button onClick={() => updateReward(editingReward.id, {})}>Save Changes</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
