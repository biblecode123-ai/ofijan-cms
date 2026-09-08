"use client";

import React, { useEffect, useState } from "react";
import { quizEngineAdminApi } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2, Flame, Edit3, Award } from "lucide-react";
import { SectionHeader } from "@/components/admin/section-header";
import { StatPill } from "@/components/admin/stat-pill";

interface StreakMilestone {
  id: number;
  required_days: number;
  reward_xp: number;
  name: string;
  description?: string | null;
  is_active: boolean;
  sort_order: number;
}

const emptyForm = {
  required_days: 7,
  reward_xp: 50,
  name: "",
  description: "",
  is_active: true,
  sort_order: 0,
};

export default function AdminStreakMilestonesPage() {
  const [milestones, setMilestones] = useState<StreakMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StreakMilestone | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const fetchMilestones = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await quizEngineAdminApi.getStreakMilestones();
      const items = Array.isArray(data) ? data : (data as any)?.data || [];
      setMilestones(Array.isArray(items) ? items : []);
    } catch (err: any) {
      console.error("Failed to fetch streak milestones:", err);
      setError(err?.message || "Failed to load streak milestones. Please try again.");
      setMilestones([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMilestones();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.required_days || !form.reward_xp) {
      toast.error("Please fill in name, days, and XP reward");
      return;
    }
    if (form.required_days <= 0 || form.reward_xp <= 0) {
      toast.error("Days and XP must be greater than 0");
      return;
    }
    try {
      setIsCreating(true);
      await quizEngineAdminApi.createStreakMilestone(form);
      toast.success("Streak milestone created");
      setIsCreateDialogOpen(false);
      setForm(emptyForm);
      fetchMilestones();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create milestone");
    } finally {
      setIsCreating(false);
    }
  };

  const openEdit = (m: StreakMilestone) => {
    setEditing(m);
    setForm({
      required_days: m.required_days,
      reward_xp: m.reward_xp,
      name: m.name,
      description: m.description || "",
      is_active: m.is_active,
      sort_order: m.sort_order ?? 0,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      setIsEditing(true);
      await quizEngineAdminApi.updateStreakMilestone(editing.id, form);
      toast.success("Streak milestone updated");
      setIsEditDialogOpen(false);
      setEditing(null);
      fetchMilestones();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update milestone");
    } finally {
      setIsEditing(false);
    }
  };

  const handleDelete = async (m: StreakMilestone) => {
    if (!confirm(`Delete the "${m.name}" milestone (${m.required_days} days)?`)) return;
    try {
      await quizEngineAdminApi.deleteStreakMilestone(m.id);
      toast.success("Milestone deleted");
      fetchMilestones();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete milestone");
    }
  };

  const columns: Column<StreakMilestone>[] = [
    {
      key: "name",
      header: "Milestone",
      render: (m) => (
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-orange-500" />
          <div>
            <p className="font-medium text-gray-900">{m.name}</p>
            {m.description && <p className="text-xs text-gray-500 line-clamp-1">{m.description}</p>}
          </div>
        </div>
      ),
    },
    {
      key: "required_days",
      header: "Required Days",
      render: (m) => <span className="font-semibold">{m.required_days} days</span>,
      sortable: true,
    },
    {
      key: "reward_xp",
      header: "XP Reward",
      render: (m) => (
        <Badge variant="warning" className="gap-1">
          <Award className="h-3 w-3" /> {m.reward_xp} XP
        </Badge>
      ),
      sortable: true,
    },
    { key: "sort_order", header: "Order", render: (m) => m.sort_order, sortable: true },
    {
      key: "is_active",
      header: "Status",
      render: (m) =>
        m.is_active ? <Badge variant="success">Active</Badge> : <Badge variant="secondary">Disabled</Badge>,
    },
  ];

  const activeCount = milestones.filter((m) => m.is_active).length;
  const maxReward = milestones.reduce((max, m) => Math.max(max, m.reward_xp), 0);

  return (
    <div className="p-6">
      <SectionHeader
        icon={Flame}
        iconClassName="bg-orange-500/10 text-orange-500"
        title="Streak Milestones"
        description="Configure XP rewards students earn for consecutive daily quiz streaks"
        action={
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                <Plus className="mr-2 h-4 w-4" />
                Add Milestone
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New Streak Milestone</DialogTitle>
                <DialogDescription>
                  Awarded once per streak cycle when a student reaches the required days.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate}>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., One Week Streak"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="required_days">Required Days</Label>
                      <Input
                        id="required_days"
                        type="number"
                        min={1}
                        value={form.required_days}
                        onChange={(e) => setForm({ ...form, required_days: Number(e.target.value) })}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="reward_xp">XP Reward</Label>
                      <Input
                        id="reward_xp"
                        type="number"
                        min={1}
                        value={form.reward_xp}
                        onChange={(e) => setForm({ ...form, reward_xp: Number(e.target.value) })}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="description">Description (Optional)</Label>
                    <Textarea
                      id="description"
                      placeholder="Shown to students when they hit the milestone..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="sort_order">Sort Order</Label>
                      <Input
                        id="sort_order"
                        type="number"
                        min={0}
                        value={form.sort_order}
                        onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Status</Label>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setForm({ ...form, is_active: !form.is_active })}
                      >
                        {form.is_active ? "Active" : "Disabled"}
                      </Button>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isCreating} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create Milestone"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Edit dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Streak Milestone</DialogTitle>
            <DialogDescription>Update the milestone configuration.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Name</Label>
                <Input
                  id="edit-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-days">Required Days</Label>
                  <Input
                    id="edit-days"
                    type="number"
                    min={1}
                    value={form.required_days}
                    onChange={(e) => setForm({ ...form, required_days: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-xp">XP Reward</Label>
                  <Input
                    id="edit-xp"
                    type="number"
                    min={1}
                    value={form.reward_xp}
                    onChange={(e) => setForm({ ...form, reward_xp: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-desc">Description</Label>
                <Textarea
                  id="edit-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-sort">Sort Order</Label>
                  <Input
                    id="edit-sort"
                    type="number"
                    min={0}
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForm({ ...form, is_active: !form.is_active })}
                  >
                    {form.is_active ? "Active" : "Disabled"}
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isEditing} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                {isEditing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <StatPill label="Total" value={milestones.length} color="violet" />
        <StatPill label="Active" value={activeCount} color="emerald" />
        <StatPill label="Max Reward" value={`${maxReward} XP`} color="amber" />
      </div>

      <AdminDataTable
        title="All Streak Milestones"
        description="Milestones are ordered by sort order, then required days"
        columns={columns}
        data={milestones}
        loading={loading}
        error={error}
        onRetry={fetchMilestones}
        emptyMessage="No streak milestones configured yet. Add one to reward consistent daily quiz participation."
        actions={[
          { label: "Edit", onClick: openEdit, icon: Edit3 },
          { label: "Delete", onClick: handleDelete, icon: undefined },
        ]}
      />
    </div>
  );
}
