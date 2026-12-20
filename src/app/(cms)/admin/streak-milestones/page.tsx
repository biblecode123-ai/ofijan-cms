"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Flame,
  Zap,
  CalendarDays,
  Trophy,
  Trash2,
  CheckCircle2,
  XCircle,
  Sparkles,
} from "lucide-react";
import {
  streakMilestoneApi,
  type StreakMilestone,
  type CreateStreakMilestonePayload,
} from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

const emptyForm = {
  name: "",
  required_days: 5,
  reward_xp: 50,
  reward_freezes: 0,
  description: "",
  sort_order: 0,
  is_active: true,
};

export default function AdminStreakMilestonesPage() {
  const [milestones, setMilestones] = useState<StreakMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedMilestone, setSelectedMilestone] = useState<StreakMilestone | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Client-side search filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  useEffect(() => {
    fetchMilestones();
  }, []);

  const fetchMilestones = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await streakMilestoneApi.getAll();
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      // Sort by days ascending for a readable milestone ladder
      list.sort((a: StreakMilestone, b: StreakMilestone) => a.required_days - b.required_days);
      setMilestones(list);
    } catch (err: any) {
      console.error("Failed to fetch streak milestones:", err);
      setError(err?.message || "Failed to load streak milestones. Please check your backend connection.");
      toast.error(err?.message || "Failed to load streak milestones.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("Milestone name is required");
        return;
      }
      if (formData.required_days < 1) {
        toast.error("Required days must be at least 1");
        return;
      }
      if (formData.reward_xp < 1) {
        toast.error("Reward XP must be at least 1");
        return;
      }
      setIsSubmitting(true);

      const payload: CreateStreakMilestonePayload = {
        name: formData.name.trim(),
        required_days: Number(formData.required_days),
        reward_xp: Number(formData.reward_xp),
        reward_freezes: Math.max(0, Math.min(10, Number(formData.reward_freezes) || 0)),
        description: formData.description.trim() || undefined,
        sort_order: Number(formData.sort_order) || 0,
        is_active: formData.is_active,
      };

      await streakMilestoneApi.create(payload);
      toast.success("Streak milestone created successfully!");
      setIsCreateOpen(false);
      resetForm();
      fetchMilestones();
    } catch (err: any) {
      console.error("Failed to create streak milestone:", err);
      toast.error(err.message || "Failed to create streak milestone");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedMilestone) return;
    try {
      if (!formData.name.trim()) {
        toast.error("Milestone name is required");
        return;
      }
      if (formData.required_days < 1) {
        toast.error("Required days must be at least 1");
        return;
      }
      if (formData.reward_xp < 1) {
        toast.error("Reward XP must be at least 1");
        return;
      }
      setIsSubmitting(true);

      const payload: Partial<CreateStreakMilestonePayload> = {
        name: formData.name.trim(),
        required_days: Number(formData.required_days),
        reward_xp: Number(formData.reward_xp),
        reward_freezes: Math.max(0, Math.min(10, Number(formData.reward_freezes) || 0)),
        description: formData.description.trim() || undefined,
        sort_order: Number(formData.sort_order) || 0,
        is_active: formData.is_active,
      };

      await streakMilestoneApi.update(selectedMilestone.id, payload);
      toast.success("Streak milestone updated successfully!");
      setIsEditOpen(false);
      resetForm();
      fetchMilestones();
    } catch (err: any) {
      console.error("Failed to update streak milestone:", err);
      toast.error(err.message || "Failed to update streak milestone");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedMilestone) return;
    try {
      setIsSubmitting(true);
      await streakMilestoneApi.delete(selectedMilestone.id);
      toast.success("Streak milestone deleted successfully!");
      setIsDeleteOpen(false);
      fetchMilestones();
    } catch (err: any) {
      console.error("Failed to delete streak milestone:", err);
      toast.error(err.message || "Failed to delete streak milestone");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setSelectedMilestone(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (m: StreakMilestone) => {
    setSelectedMilestone(m);
    setFormData({
      name: m.name || "",
      required_days: m.required_days ?? 5,
      reward_xp: m.reward_xp ?? 50,
      reward_freezes: m.reward_freezes ?? 0,
      description: m.description || "",
      sort_order: m.sort_order ?? 0,
      is_active: m.is_active ?? true,
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (m: StreakMilestone) => {
    setSelectedMilestone(m);
    setIsDeleteOpen(true);
  };

  const filtered = milestones.filter((m) => {
    const matchesSearch =
      !searchQuery ||
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(m.required_days).includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && m.is_active) ||
      (statusFilter === "inactive" && !m.is_active);
    return matchesSearch && matchesStatus;
  });

  // Statistics
  const totalMilestones = milestones.length;
  const activeMilestones = milestones.filter((m) => m.is_active).length;
  const totalRewardXp = milestones.reduce((acc, m) => acc + (m.is_active ? m.reward_xp : 0), 0);
  const longestStreak = milestones.reduce((acc, m) => Math.max(acc, m.required_days), 0);

  const columns: Column<StreakMilestone>[] = [
    {
      key: "required_days",
      header: "Streak Days",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="font-mono bg-orange-50 text-orange-700 border-orange-200 font-semibold px-2 py-0.5"
          >
            {item.required_days} days
          </Badge>
        </div>
      ),
    },
    {
      key: "name",
      header: "Milestone",
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">{safeRender(item.name)}</span>
          {item.description && (
            <span className="text-xs text-slate-400 line-clamp-1">{safeRender(item.description)}</span>
          )}
        </div>
      ),
    },
    {
      key: "reward_xp",
      header: "Reward XP",
      render: (item) => (
        <div className="flex items-center gap-1.5 text-amber-600 font-medium">
          <Zap className="h-4 w-4 fill-amber-400 text-amber-500" />
          <span>{item.reward_xp.toLocaleString()} XP</span>
        </div>
      ),
    },
    {
      key: "reward_freezes",
      header: "Streak freezes",
      render: (item) => (
        <span className={item.reward_freezes ? "text-sky-700 font-medium" : "text-slate-400"}>
          {item.reward_freezes ? `🧊 +${item.reward_freezes}` : "—"}
        </span>
      ),
    },
    {
      key: "sort_order",
      header: "Order",
      render: (item) => (
        <span className="font-mono text-slate-500 text-sm">{item.sort_order ?? 0}</span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (item) => (
        <Badge
          className={
            item.is_active
              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-200"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200"
          }
        >
          {item.is_active ? (
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Active
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <XCircle className="h-3.5 w-3.5 text-slate-400" /> Disabled
            </span>
          )}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stat Summary Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-orange-100 uppercase tracking-wider">Total Milestones</p>
              <h3 className="text-3xl font-extrabold mt-1">{totalMilestones}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Flame className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-100 uppercase tracking-wider">Active Rewards</p>
              <h3 className="text-3xl font-extrabold mt-1">{activeMilestones}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Trophy className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500 to-cyan-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-blue-100 uppercase tracking-wider">Longest Milestone</p>
              <h3 className="text-3xl font-extrabold mt-1">{longestStreak}</h3>
              <p className="text-[11px] text-blue-200 mt-0.5">consecutive days</p>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <CalendarDays className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-amber-100 uppercase tracking-wider">Active XP Pool</p>
              <h3 className="text-3xl font-extrabold mt-1">{totalRewardXp.toLocaleString()}</h3>
              <p className="text-[11px] text-amber-200 mt-0.5">total reward XP</p>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Zap className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Data Table */}
      <AdminDataTable
        title="Streak Milestones"
        description="Configure XP rewards students earn for maintaining continuous quiz streaks. Rewards are applied idempotently by the backend — nothing is hardcoded."
        data={filtered}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={fetchMilestones}
        onSearch={(q) => setSearchQuery(q)}
        searchPlaceholder="Search milestone name or days..."
        onAdd={openCreateDialog}
        addLabel="Add Milestone"
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
        filters={
          <div className="flex items-center gap-2">
            <Button
              variant={statusFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("all")}
            >
              All ({milestones.length})
            </Button>
            <Button
              variant={statusFilter === "active" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("active")}
            >
              Active ({activeMilestones})
            </Button>
            <Button
              variant={statusFilter === "inactive" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("inactive")}
            >
              Disabled ({milestones.length - activeMilestones})
            </Button>
          </div>
        }
        emptyMessage="No streak milestones configured yet. Add one to start rewarding consistent quiz streaks."
      />

      {/* Create Milestone Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Flame className="h-5 w-5 text-orange-500" />
              Add Streak Milestone
            </DialogTitle>
            <DialogDescription>
              Students earn the reward XP once their quiz streak reaches the required number of
              consecutive days. Each milestone can only trigger once per student.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-name" className="text-right">Name <span className="text-red-500">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. One Week Streak"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-days" className="text-right">Days <span className="text-red-500">*</span></Label>
              <Input
                id="create-days"
                type="number"
                min="1"
                value={formData.required_days}
                onChange={(e) => setFormData({ ...formData, required_days: Number(e.target.value) })}
                placeholder="5"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-xp" className="text-right">Reward XP <span className="text-red-500">*</span></Label>
              <Input
                id="create-xp"
                type="number"
                min="1"
                value={formData.reward_xp}
                onChange={(e) => setFormData({ ...formData, reward_xp: Number(e.target.value) })}
                placeholder="50"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-freezes" className="text-right">Streak freezes</Label>
              <div className="col-span-3">
                <Input
                  id="create-freezes"
                  type="number"
                  min="0"
                  max="10"
                  value={formData.reward_freezes}
                  onChange={(e) => setFormData({ ...formData, reward_freezes: Number(e.target.value) })}
                  placeholder="0"
                />
                <p className="text-xs text-slate-500 mt-1">Each freeze covers one missed day so the streak isn&apos;t lost. Students hold at most the cap set in Quiz rules.</p>
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-order" className="text-right">Sort Order</Label>
              <Input
                id="create-order"
                type="number"
                min="0"
                value={formData.sort_order}
                onChange={(e) => setFormData({ ...formData, sort_order: Number(e.target.value) })}
                placeholder="0"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-desc" className="text-right">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g. Keep your streak alive for 5 days"
                className="col-span-3 min-h-[70px]"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-active" className="text-right">Active</Label>
              <div className="col-span-3 flex items-center gap-2">
                <Switch
                  id="create-active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <span className="text-xs text-slate-500">
                  {formData.is_active ? "Reward is enabled" : "Reward is disabled"}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting} className="bg-orange-600 hover:bg-orange-700">
              {isSubmitting ? "Creating..." : "Add Milestone"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Milestone Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Edit Milestone: {selectedMilestone?.name}
            </DialogTitle>
            <DialogDescription>Update the streak days, reward XP, or status for this milestone.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-name" className="text-right">Name <span className="text-red-500">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-days" className="text-right">Days <span className="text-red-500">*</span></Label>
              <Input
                id="edit-days"
                type="number"
                min="1"
                value={formData.required_days}
                onChange={(e) => setFormData({ ...formData, required_days: Number(e.target.value) })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-xp" className="text-right">Reward XP <span className="text-red-500">*</span></Label>
              <Input
                id="edit-xp"
                type="number"
                min="1"
                value={formData.reward_xp}
                onChange={(e) => setFormData({ ...formData, reward_xp: Number(e.target.value) })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-freezes" className="text-right">Streak freezes</Label>
              <div className="col-span-3">
                <Input
                  id="edit-freezes"
                  type="number"
                  min="0"
                  max="10"
                  value={formData.reward_freezes}
                  onChange={(e) => setFormData({ ...formData, reward_freezes: Number(e.target.value) })}
                  placeholder="0"
                />
                <p className="text-xs text-slate-500 mt-1">Each freeze covers one missed day so the streak isn&apos;t lost. Students hold at most the cap set in Quiz rules.</p>
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-order" className="text-right">Sort Order</Label>
              <Input
                id="edit-order"
                type="number"
                min="0"
                value={formData.sort_order}
                onChange={(e) => setFormData({ ...formData, sort_order: Number(e.target.value) })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-desc" className="text-right">Description</Label>
              <Textarea
                id="edit-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="col-span-3 min-h-[70px]"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-active" className="text-right">Active</Label>
              <div className="col-span-3 flex items-center gap-2">
                <Switch
                  id="edit-active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <span className="text-xs text-slate-500">
                  {formData.is_active ? "Reward is enabled" : "Reward is disabled"}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Delete Streak Milestone
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedMilestone?.name}</strong> (
              {selectedMilestone?.required_days} days → {selectedMilestone?.reward_xp} XP)? Students
              who already earned this reward keep their XP — only future rewards are affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Milestone"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
