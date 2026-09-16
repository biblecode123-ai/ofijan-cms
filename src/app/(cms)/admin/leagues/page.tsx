"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Trophy,
  Shield,
  Users,
  Plus,
  Trash2,
  UserPlus,
  BookOpen,
  Zap,
  CheckCircle2,
  XCircle,
  Search,
  Loader2,
} from "lucide-react";
import { adminLeagueApi, userApi, type League, type LeagueParticipant } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

export default function AdminLeaguesPage() {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);

  // Selection & Form States
  const [selectedLeague, setSelectedLeague] = useState<League | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    tier_order: 0,
    min_xp: 0,
    icon: "🏆",
    is_active: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Participant Management States
  const [participants, setParticipants] = useState<LeagueParticipant[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [searchedUsers, setSearchedUsers] = useState<any[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedUserToAdd, setSelectedUserToAdd] = useState<any | null>(null);
  const [addingParticipant, setAddingParticipant] = useState(false);

  // Search Filter for Leagues Table
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  useEffect(() => {
    fetchLeagues();
  }, []);

  const fetchLeagues = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await adminLeagueApi.getLeagues();
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      setLeagues(list);
    } catch (err: any) {
      console.error("Failed to fetch leagues:", err);
      setError(err?.message || "Failed to load leagues. Please check your backend connection.");
      toast.error(err?.message || "Failed to load leagues.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("League name is required");
        return;
      }
      setIsSubmitting(true);

      await adminLeagueApi.createLeague({
        name: formData.name,
        slug: formData.slug.trim() || undefined,
        tier_order: Number(formData.tier_order) || 0,
        min_xp: Number(formData.min_xp) || 0,
        icon: formData.icon.trim() || "🏆",
        is_active: formData.is_active,
      });

      toast.success("League created successfully!");
      setIsCreateOpen(false);
      resetForm();
      fetchLeagues();
    } catch (err: any) {
      console.error("Failed to create league:", err);
      toast.error(err.message || "Failed to create league");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedLeague) return;
    try {
      if (!formData.name.trim()) {
        toast.error("League name is required");
        return;
      }
      setIsSubmitting(true);

      await adminLeagueApi.updateLeague(selectedLeague.id, {
        name: formData.name,
        slug: formData.slug.trim() || undefined,
        tier_order: Number(formData.tier_order) || 0,
        min_xp: Number(formData.min_xp) || 0,
        icon: formData.icon.trim() || "🏆",
        is_active: formData.is_active,
      });

      toast.success("League updated successfully!");
      setIsEditOpen(false);
      resetForm();
      fetchLeagues();
    } catch (err: any) {
      console.error("Failed to update league:", err);
      toast.error(err.message || "Failed to update league");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedLeague) return;
    try {
      setIsSubmitting(true);
      await adminLeagueApi.deleteLeague(selectedLeague.id);
      toast.success("League deleted successfully!");
      setIsDeleteOpen(false);
      fetchLeagues();
    } catch (err: any) {
      console.error("Failed to delete league:", err);
      toast.error(err.message || "Failed to delete league. It might have active quizzes or awards.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Participant Operations
  const openParticipantsModal = async (league: League) => {
    setSelectedLeague(league);
    setIsParticipantsOpen(true);
    setParticipantSearch("");
    setUserSearchQuery("");
    setSearchedUsers([]);
    setSelectedUserToAdd(null);
    fetchParticipants(league.id, "");
  };

  const fetchParticipants = async (leagueId: number, search: string) => {
    try {
      setParticipantsLoading(true);
      const res = await adminLeagueApi.getParticipants(leagueId, { search, per_page: 50 });
      const data = res?.data || (Array.isArray(res) ? res : []);
      setParticipants(data);
    } catch (err: any) {
      console.error("Failed to fetch participants:", err);
      toast.error(err?.message || "Failed to load participants for this league.");
    } finally {
      setParticipantsLoading(false);
    }
  };

  const handleSearchUsers = async (query: string) => {
    setUserSearchQuery(query);
    if (!query.trim() || query.length < 2) {
      setSearchedUsers([]);
      return;
    }
    try {
      setSearchingUsers(true);
      const res = await userApi.getAll({ q: query, limit: 10 });
      const list = res?.data || (Array.isArray(res) ? res : []);
      setSearchedUsers(list);
    } catch (err) {
      console.error("Error searching users:", err);
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleAddParticipant = async () => {
    if (!selectedLeague || !selectedUserToAdd) {
      toast.error("Please select a user to add as participant");
      return;
    }
    try {
      setAddingParticipant(true);
      await adminLeagueApi.addParticipant(selectedLeague.id, selectedUserToAdd.id);
      toast.success(`Enrolled ${selectedUserToAdd.name || selectedUserToAdd.email} into ${selectedLeague.name}`);
      setSelectedUserToAdd(null);
      setUserSearchQuery("");
      setSearchedUsers([]);
      fetchParticipants(selectedLeague.id, participantSearch);
      fetchLeagues(); // Update counts
    } catch (err: any) {
      console.error("Failed to add participant:", err);
      toast.error(err.message || "Failed to add participant");
    } finally {
      setAddingParticipant(false);
    }
  };

  const handleRemoveParticipant = async (studentId: number, studentName: string) => {
    if (!selectedLeague) return;
    try {
      await adminLeagueApi.removeParticipant(selectedLeague.id, studentId);
      toast.success(`Removed ${studentName} from ${selectedLeague.name}`);
      fetchParticipants(selectedLeague.id, participantSearch);
      fetchLeagues(); // Update counts
    } catch (err: any) {
      console.error("Failed to remove participant:", err);
      toast.error(err.message || "Failed to remove participant");
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      slug: "",
      tier_order: 0,
      min_xp: 0,
      icon: "🏆",
      is_active: true,
    });
    setSelectedLeague(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (league: League) => {
    setSelectedLeague(league);
    setFormData({
      name: league.name || "",
      slug: league.slug || "",
      tier_order: league.tier_order ?? 0,
      min_xp: league.min_xp ?? 0,
      icon: league.icon || "🏆",
      is_active: league.is_active ?? true,
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (league: League) => {
    setSelectedLeague(league);
    setIsDeleteOpen(true);
  };

  // Filtered Leagues Data
  const filteredLeagues = leagues.filter((league) => {
    const matchesSearch =
      !searchQuery ||
      league.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      league.slug.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && league.is_active) ||
      (statusFilter === "inactive" && !league.is_active);
    return matchesSearch && matchesStatus;
  });

  // Calculate Statistics
  const totalLeagues = leagues.length;
  const activeLeagues = leagues.filter((l) => l.is_active).length;
  const totalParticipants = leagues.reduce((acc, l) => acc + (l.memberships_count || 0), 0);
  const totalQuizzes = leagues.reduce((acc, l) => acc + (l.quizzes_count || 0), 0);

  const columns: Column<League>[] = [
    {
      key: "tier_order",
      header: "Tier Order",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono bg-slate-50 text-slate-700 border-slate-300 font-semibold px-2 py-0.5">
            Tier {item.tier_order}
          </Badge>
        </div>
      ),
    },
    {
      key: "name",
      header: "League Name",
      render: (item) => (
        <div className="flex items-center gap-3">
          <span className="text-2xl select-none" role="img" aria-label={item.name}>
            {item.icon || "🏆"}
          </span>
          <div className="flex flex-col">
            <span className="font-bold text-slate-900">{safeRender(item.name)}</span>
            <span className="text-xs text-slate-400 font-mono">slug: {safeRender(item.slug)}</span>
          </div>
        </div>
      ),
    },
    {
      key: "min_xp",
      header: "Min XP Threshold",
      render: (item) => (
        <div className="flex items-center gap-1.5 text-amber-600 font-medium">
          <Zap className="h-4 w-4 fill-amber-400 text-amber-500" />
          <span>{item.min_xp.toLocaleString()} XP</span>
        </div>
      ),
    },
    {
      key: "memberships_count",
      header: "Participants",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-indigo-500" />
          <span className="font-semibold text-slate-800">{item.memberships_count ?? 0} enrolled</span>
        </div>
      ),
    },
    {
      key: "quizzes_count",
      header: "Linked Quizzes",
      render: (item) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-emerald-500" />
          <span className="font-semibold text-slate-800">{item.quizzes_count ?? 0} quizzes</span>
        </div>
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
              <XCircle className="h-3.5 w-3.5 text-slate-400" /> Inactive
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
        <Card className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-100 uppercase tracking-wider">Total Leagues</p>
              <h3 className="text-3xl font-extrabold mt-1">{totalLeagues}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Shield className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-100 uppercase tracking-wider">Active Leagues</p>
              <h3 className="text-3xl font-extrabold mt-1">{activeLeagues}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Trophy className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500 to-cyan-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-blue-100 uppercase tracking-wider">Enrolled Participants</p>
              <h3 className="text-3xl font-extrabold mt-1">{totalParticipants}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <Users className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-amber-100 uppercase tracking-wider">Total Quizzes</p>
              <h3 className="text-3xl font-extrabold mt-1">{totalQuizzes}</h3>
            </div>
            <div className="p-3 bg-white/15 rounded-xl backdrop-blur-sm">
              <BookOpen className="h-7 w-7 text-white" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Data Table */}
      <AdminDataTable
        title="League & Participant Management"
        description="Create competitive league tiers (Science, Haramaya, Football, etc.), manage settings, and enroll participants."
        data={filteredLeagues}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={fetchLeagues}
        onSearch={(q) => setSearchQuery(q)}
        searchPlaceholder="Search league name or slug..."
        onAdd={openCreateDialog}
        addLabel="Create League"
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
        actions={[
          {
            label: "Manage Participants",
            onClick: openParticipantsModal,
            icon: Users,
          },
        ]}
        filters={
          <div className="flex items-center gap-2">
            <Button
              variant={statusFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("all")}
            >
              All ({leagues.length})
            </Button>
            <Button
              variant={statusFilter === "active" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("active")}
            >
              Active ({activeLeagues})
            </Button>
            <Button
              variant={statusFilter === "inactive" ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter("inactive")}
            >
              Inactive ({leagues.length - activeLeagues})
            </Button>
          </div>
        }
        emptyMessage="No leagues found. Create a new league to start building competitive tiers."
      />

      {/* Create League Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Trophy className="h-5 w-5 text-amber-500" />
              Create New League Tier
            </DialogTitle>
            <DialogDescription>
              Define league tier attributes. Any student reaching the minimum XP threshold satisfies this tier.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-icon" className="text-right">Icon</Label>
              <Input
                id="create-icon"
                value={formData.icon}
                onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                placeholder="🏆 or 👑"
                className="col-span-3 text-lg"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-name" className="text-right">Name <span className="text-red-500">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Science Masters League"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-slug" className="text-right">Slug</Label>
              <Input
                id="create-slug"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                placeholder="e.g. science-masters (auto-generated if empty)"
                className="col-span-3 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-tier" className="text-right">Tier Order</Label>
              <Input
                id="create-tier"
                type="number"
                min="0"
                value={formData.tier_order}
                onChange={(e) => setFormData({ ...formData, tier_order: Number(e.target.value) })}
                placeholder="0"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="create-minxp" className="text-right">Min XP</Label>
              <Input
                id="create-minxp"
                type="number"
                min="0"
                value={formData.min_xp}
                onChange={(e) => setFormData({ ...formData, min_xp: Number(e.target.value) })}
                placeholder="500"
                className="col-span-3"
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
                  {formData.is_active ? "Visible and available for students" : "Hidden / Inactive"}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-700">
              {isSubmitting ? "Creating..." : "Create League"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit League Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Shield className="h-5 w-5 text-indigo-600" />
              Edit League: {selectedLeague?.name}
            </DialogTitle>
            <DialogDescription>Update settings and XP requirements for this league.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-icon" className="text-right">Icon</Label>
              <Input
                id="edit-icon"
                value={formData.icon}
                onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                className="col-span-3 text-lg"
              />
            </div>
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
              <Label htmlFor="edit-slug" className="text-right">Slug</Label>
              <Input
                id="edit-slug"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                className="col-span-3 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-tier" className="text-right">Tier Order</Label>
              <Input
                id="edit-tier"
                type="number"
                min="0"
                value={formData.tier_order}
                onChange={(e) => setFormData({ ...formData, tier_order: Number(e.target.value) })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-minxp" className="text-right">Min XP</Label>
              <Input
                id="edit-minxp"
                type="number"
                min="0"
                value={formData.min_xp}
                onChange={(e) => setFormData({ ...formData, min_xp: Number(e.target.value) })}
                className="col-span-3"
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
                  {formData.is_active ? "Visible and available for students" : "Hidden / Inactive"}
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
            <DialogTitle className="text-red-600">Delete League</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedLeague?.name}</strong>?
              Note: Deleting is blocked if quizzes or leaderboard scores reference this league.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete League"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Participants Modal */}
      <Dialog open={isParticipantsOpen} onOpenChange={setIsParticipantsOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[85vh] flex flex-col p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Users className="h-5 w-5 text-indigo-600" />
              Manage Participants - {selectedLeague?.icon} {selectedLeague?.name}
            </DialogTitle>
            <DialogDescription>
              View and manually enroll or unenroll students in this league.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-6 py-2 pr-1">
            {/* Add Participant Section */}
            <Card className="bg-slate-50/80 border-slate-200">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-800">
                  <UserPlus className="h-4 w-4 text-indigo-500" />
                  Enroll New Participant
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="search"
                    placeholder="Search user by name or email to enroll..."
                    value={userSearchQuery}
                    onChange={(e) => handleSearchUsers(e.target.value)}
                    className="pl-9 bg-white"
                  />
                  {searchingUsers && (
                    <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
                  )}
                </div>

                {/* Searched Users Results Dropdown */}
                {searchedUsers.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-lg shadow-sm max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {searchedUsers.map((u) => {
                      const isAlreadyEnrolled = participants.some((p) => p.student_id === u.id);
                      const isSelected = selectedUserToAdd?.id === u.id;
                      return (
                        <div
                          key={u.id}
                          onClick={() => !isAlreadyEnrolled && setSelectedUserToAdd(u)}
                          className={`flex items-center justify-between p-2.5 text-sm transition-colors cursor-pointer ${
                            isAlreadyEnrolled
                              ? "bg-slate-50 opacity-60 cursor-not-allowed"
                              : isSelected
                              ? "bg-indigo-50 border-l-4 border-indigo-600"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="font-medium text-slate-900">{u.name || "Unnamed"}</span>
                            <span className="text-xs text-slate-500">{u.email}</span>
                          </div>
                          {isAlreadyEnrolled ? (
                            <Badge variant="outline" className="text-xs text-slate-500 bg-slate-100">
                              Already Joined
                            </Badge>
                          ) : isSelected ? (
                            <Badge className="bg-indigo-600 text-white">Selected</Badge>
                          ) : (
                            <Button size="sm" variant="ghost" className="h-7 text-xs">
                              Select
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {selectedUserToAdd && (
                  <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                    <div>
                      <p className="text-xs font-semibold text-indigo-900">Selected for Enrollment:</p>
                      <p className="text-sm font-bold text-indigo-950">
                        {selectedUserToAdd.name} ({selectedUserToAdd.email})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedUserToAdd(null)}
                        disabled={addingParticipant}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleAddParticipant}
                        disabled={addingParticipant}
                        className="bg-indigo-600 hover:bg-indigo-700"
                      >
                        {addingParticipant ? "Enrolling..." : "Enroll Student"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Enrolled Participants List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">
                  Enrolled Students ({participants.length})
                </h4>
                <div className="w-64">
                  <Input
                    placeholder="Filter participants..."
                    value={participantSearch}
                    onChange={(e) => {
                      setParticipantSearch(e.target.value);
                      if (selectedLeague) fetchParticipants(selectedLeague.id, e.target.value);
                    }}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              {participantsLoading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                </div>
              ) : participants.length === 0 ? (
                <div className="text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-slate-500 text-sm">
                  No participants enrolled in this league yet.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
                  {participants.map((p) => (
                    <div
                      key={p.membership_id || p.student_id}
                      className="flex items-center justify-between p-3 bg-white hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">
                          {(p.name || p.email || "U").charAt(0).toUpperCase()}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900 text-sm">{p.name}</span>
                          <span className="text-xs text-slate-500">{p.email}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-xs text-slate-400">
                          Joined: {p.joined_at ? new Date(p.joined_at).toLocaleDateString() : "N/A"}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRemoveParticipant(p.student_id, p.name)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 px-2"
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsParticipantsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
