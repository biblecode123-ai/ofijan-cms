"use client";

import React, { useEffect, useState, useCallback } from "react";
import { quizEngineAdminApi, userApi, type User } from "@/lib/api";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Plus,
  Loader2,
  Trophy,
  Medal,
  Users,
  Pencil,
  Trash2,
  Eye,
  UserPlus,
  UserMinus,
  Crown,
} from "lucide-react";
import { SectionHeader } from "@/components/admin/section-header";
import { StatPill } from "@/components/admin/stat-pill";

interface League {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  tier_order: number;
  min_xp: number;
  icon?: string | null;
  is_active: boolean;
  memberships_count?: number;
  created_at?: string;
}

interface LeaderboardRow {
  rank: number;
  user: { id: number | null; name: string | null };
  total_xp: number;
  quizzes_completed: number;
}

interface Participant {
  membership_id: number;
  student_id: number;
  name?: string | null;
  email?: string | null;
  joined_at?: string | null;
}

const PERIODS = [
  { value: "all_time", label: "All Time" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const;

type Period = (typeof PERIODS)[number]["value"];

const EMPTY_FORM = {
  name: "",
  description: "",
  tier_order: 0,
  min_xp: 0,
  icon: "",
  is_active: true,
};

export default function AdminLeaguesPage() {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Create dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ ...EMPTY_FORM });

  // Edit dialog
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editing, setEditing] = useState<League | null>(null);
  const [editForm, setEditForm] = useState({ ...EMPTY_FORM });
  const [isSaving, setIsSaving] = useState(false);

  // Manage dialog (participants + leaderboard)
  const [managing, setManaging] = useState<League | null>(null);
  const [manageTab, setManageTab] = useState<"participants" | "leaderboard">("participants");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsPage, setParticipantsPage] = useState(1);
  const [participantsTotalPages, setParticipantsTotalPages] = useState(1);
  const [participantSearch, setParticipantSearch] = useState("");
  const [boardRows, setBoardRows] = useState<LeaderboardRow[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardPeriod, setBoardPeriod] = useState<Period>("all_time");
  const [addStudentId, setAddStudentId] = useState("");
  const [isAddingParticipant, setIsAddingParticipant] = useState(false);

  const fetchLeagues = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await quizEngineAdminApi.getLeagues();
      const data = Array.isArray(res) ? res : (res as any)?.data || [];
      setLeagues(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "Failed to load leagues.");
      setLeagues([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeagues();
  }, [fetchLeagues]);

  const filtered = leagues.filter((l) =>
    searchQuery
      ? l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.slug.toLowerCase().includes(searchQuery.toLowerCase())
      : true
  );

  const stats = {
    total: leagues.length,
    active: leagues.filter((l) => l.is_active).length,
    members: leagues.reduce((sum, l) => sum + (l.memberships_count || 0), 0),
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) {
      toast.error("League name is required");
      return;
    }
    try {
      setIsCreating(true);
      await quizEngineAdminApi.createLeague({
        ...createForm,
        tier_order: Number(createForm.tier_order) || 0,
        min_xp: Number(createForm.min_xp) || 0,
        icon: createForm.icon || null,
        description: createForm.description || null,
      });
      toast.success("League created successfully!");
      setIsCreateOpen(false);
      setCreateForm({ ...EMPTY_FORM });
      fetchLeagues();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create league");
    } finally {
      setIsCreating(false);
    }
  };

  const openEdit = (league: League) => {
    setEditing(league);
    setEditForm({
      name: league.name,
      description: league.description || "",
      tier_order: league.tier_order ?? 0,
      min_xp: league.min_xp ?? 0,
      icon: league.icon || "",
      is_active: league.is_active,
    });
    setIsEditOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editForm.name.trim()) {
      toast.error("League name is required");
      return;
    }
    try {
      setIsSaving(true);
      await quizEngineAdminApi.updateLeague(editing.id, {
        ...editForm,
        tier_order: Number(editForm.tier_order) || 0,
        min_xp: Number(editForm.min_xp) || 0,
        icon: editForm.icon || null,
        description: editForm.description || null,
      });
      toast.success("League updated successfully!");
      setIsEditOpen(false);
      setEditing(null);
      fetchLeagues();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update league");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (league: League) => {
    if (!confirm(`Delete league "${league.name}"? Memberships and leaderboard history will be removed.`)) return;
    try {
      await quizEngineAdminApi.deleteLeague(league.id);
      toast.success("League deleted");
      fetchLeagues();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete league");
    }
  };

  const openManage = (league: League) => {
    setManaging(league);
    setManageTab("participants");
    setParticipantsPage(1);
    setParticipantSearch("");
    setBoardPeriod("all_time");
    setBoardRows([]);
    setParticipants([]);
  };

  const fetchParticipants = useCallback(
    async (leagueId: number, page = 1, search = "") => {
      try {
        setParticipantsLoading(true);
        const res = await quizEngineAdminApi.getLeagueParticipants(leagueId, {
          page: String(page),
          per_page: "50",
          ...(search ? { search } : {}),
        });
        const payload = (res as any)?.data || {};
        setParticipants(Array.isArray(payload.data) ? payload.data : []);
        setParticipantsTotalPages(Number(payload.total_pages || 1));
      } catch (err: any) {
        toast.error(err?.message || "Failed to load participants");
        setParticipants([]);
      } finally {
        setParticipantsLoading(false);
      }
    },
    []
  );

  const fetchBoard = useCallback(async (leagueId: number, period: Period) => {
    try {
      setBoardLoading(true);
      const res = await quizEngineAdminApi.getLeagueLeaderboard(leagueId, period, 50);
      const data = Array.isArray(res) ? res : (res as any)?.data || [];
      setBoardRows(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load leaderboard");
      setBoardRows([]);
    } finally {
      setBoardLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!managing) return;
    if (manageTab === "participants") {
      fetchParticipants(managing.id, participantsPage, participantSearch);
    } else {
      fetchBoard(managing.id, boardPeriod);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [managing?.id, manageTab, participantsPage, participantSearch, boardPeriod]);

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managing || !addStudentId.trim()) {
      toast.error("Enter a student ID to add");
      return;
    }
    try {
      setIsAddingParticipant(true);
      await quizEngineAdminApi.addLeagueParticipant(managing.id, Number(addStudentId));
      toast.success("Participant added to league");
      setAddStudentId("");
      fetchParticipants(managing.id, participantsPage, participantSearch);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add participant");
    } finally {
      setIsAddingParticipant(false);
    }
  };

  const handleRemoveParticipant = async (participant: Participant) => {
    if (!managing) return;
    if (!confirm(`Remove ${participant.name || `student #${participant.student_id}`} from "${managing.name}"? Their XP history is kept.`)) return;
    try {
      await quizEngineAdminApi.removeLeagueParticipant(managing.id, participant.student_id);
      toast.success("Participant removed");
      fetchParticipants(managing.id, participantsPage, participantSearch);
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove participant");
    }
  };

  const columns: Column<League>[] = [
    {
      key: "name",
      header: "League",
      render: (l) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-violet-600" />
          </div>
          <div>
            <div className="font-medium text-gray-900">{l.name}</div>
            <div className="text-xs text-gray-500">{l.slug}</div>
          </div>
        </div>
      ),
    },
    {
      key: "tier_order",
      header: "Tier",
      render: (l) => <span className="text-gray-700">#{l.tier_order}</span>,
    },
    {
      key: "min_xp",
      header: "Min XP",
      render: (l) => <span className="text-gray-700">{l.min_xp.toLocaleString()}</span>,
    },
    {
      key: "memberships_count",
      header: "Members",
      render: (l) => (
        <span className="inline-flex items-center gap-1 text-gray-700">
          <Users className="w-3.5 h-3.5 text-gray-400" />
          {l.memberships_count ?? 0}
        </span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (l) =>
        l.is_active ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="secondary">Inactive</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        icon={Trophy}
        iconClassName="bg-violet-100 text-violet-600"
        title="Quiz Leagues"
        description="Create and manage competition leagues for the Quiz Engine"
        action={
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                <Plus className="mr-2 h-4 w-4" />
                Create League
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create New League</DialogTitle>
                <DialogDescription>
                  A league groups quizzes whose completions feed the same leaderboard. Leagues have no date window — each quiz owns its own availability.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate}>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="league-name">Name *</Label>
                    <Input
                      id="league-name"
                      placeholder="e.g., Science League"
                      value={createForm.name}
                      onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="league-description">Description</Label>
                    <Textarea
                      id="league-description"
                      placeholder="What this league is about..."
                      value={createForm.description}
                      onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="league-tier">Tier Order</Label>
                      <Input
                        id="league-tier"
                        type="number"
                        min={0}
                        value={createForm.tier_order}
                        onChange={(e) => setCreateForm({ ...createForm, tier_order: Number(e.target.value) })}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="league-minxp">Min XP</Label>
                      <Input
                        id="league-minxp"
                        type="number"
                        min={0}
                        value={createForm.min_xp}
                        onChange={(e) => setCreateForm({ ...createForm, min_xp: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="league-icon">Icon (optional)</Label>
                    <Input
                      id="league-icon"
                      placeholder="e.g., 🏆 or an icon name"
                      value={createForm.icon}
                      onChange={(e) => setCreateForm({ ...createForm, icon: e.target.value })}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={createForm.is_active}
                      onChange={(e) => setCreateForm({ ...createForm, is_active: e.target.checked })}
                      className="rounded border-gray-300"
                    />
                    Active (visible to students)
                  </label>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isCreating} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create League"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-2">
        <StatPill label="Total Leagues" value={stats.total} color="violet" />
        <StatPill label="Active" value={stats.active} color="emerald" />
        <StatPill label="Total Members" value={stats.members} color="blue" />
      </div>

      <AdminDataTable
        title="Leagues"
        description="All quiz competition leagues"
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={fetchLeagues}
        onSearch={setSearchQuery}
        searchPlaceholder="Search leagues by name or slug..."
        searchValue={searchQuery}
        emptyMessage="No leagues yet. Create your first league to group quizzes into competitions."
        actions={[
          { label: "Manage", onClick: openManage, icon: Users },
          { label: "Edit", onClick: openEdit, icon: Pencil },
          { label: "Delete", onClick: handleDelete, icon: Trash2 },
        ]}
      />

      {/* Edit dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit League</DialogTitle>
            <DialogDescription>Update the league configuration.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-league-name">Name *</Label>
                <Input
                  id="edit-league-name"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-league-description">Description</Label>
                <Textarea
                  id="edit-league-description"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-league-tier">Tier Order</Label>
                  <Input
                    id="edit-league-tier"
                    type="number"
                    min={0}
                    value={editForm.tier_order}
                    onChange={(e) => setEditForm({ ...editForm, tier_order: Number(e.target.value) })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-league-minxp">Min XP</Label>
                  <Input
                    id="edit-league-minxp"
                    type="number"
                    min={0}
                    value={editForm.min_xp}
                    onChange={(e) => setEditForm({ ...editForm, min_xp: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-league-icon">Icon</Label>
                <Input
                  id="edit-league-icon"
                  value={editForm.icon}
                  onChange={(e) => setEditForm({ ...editForm, icon: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editForm.is_active}
                  onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                  className="rounded border-gray-300"
                />
                Active (visible to students)
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                {isSaving ? (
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

      {/* Manage dialog: participants + leaderboard */}
      <Dialog open={!!managing} onOpenChange={(open) => !open && setManaging(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-violet-600" />
              {managing?.name}
            </DialogTitle>
            <DialogDescription>Manage members and view the league leaderboard.</DialogDescription>
          </DialogHeader>

          <div className="flex gap-2 border-b border-gray-200 pb-2">
            <button
              onClick={() => setManageTab("participants")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${manageTab === "participants" ? "bg-violet-100 text-violet-700" : "text-gray-500 hover:text-gray-700"}`}
            >
              <Users className="inline w-4 h-4 mr-1" />
              Participants
            </button>
            <button
              onClick={() => setManageTab("leaderboard")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${manageTab === "leaderboard" ? "bg-violet-100 text-violet-700" : "text-gray-500 hover:text-gray-700"}`}
            >
              <Medal className="inline w-4 h-4 mr-1" />
              Leaderboard
            </button>
          </div>

          {manageTab === "participants" && managing && (
            <div className="space-y-4">
              <form onSubmit={handleAddParticipant} className="flex gap-2">
                <Input
                  placeholder="Student ID to enroll..."
                  value={addStudentId}
                  onChange={(e) => setAddStudentId(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={isAddingParticipant} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                  {isAddingParticipant ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4 mr-1" />}
                  Add
                </Button>
              </form>

              <Input
                placeholder="Search participants by name or email..."
                value={participantSearch}
                onChange={(e) => {
                  setParticipantSearch(e.target.value);
                  setParticipantsPage(1);
                }}
              />

              {participantsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
                </div>
              ) : participants.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-8">
                  No participants in this league yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {participants.map((p) => (
                    <div
                      key={p.membership_id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-gray-100 bg-gray-50/50"
                    >
                      <div>
                        <div className="text-sm font-medium text-gray-900">{p.name || `Student #${p.student_id}`}</div>
                        <div className="text-xs text-gray-500">{p.email || "—"}</div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveParticipant(p)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {participantsTotalPages > 1 && (
                    <div className="flex items-center justify-between pt-2 text-sm">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={participantsPage <= 1}
                        onClick={() => setParticipantsPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <span className="text-gray-500">
                        Page {participantsPage} of {participantsTotalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={participantsPage >= participantsTotalPages}
                        onClick={() => setParticipantsPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {manageTab === "leaderboard" && managing && (
            <div className="space-y-4">
              <Select value={boardPeriod} onValueChange={(v) => setBoardPeriod(v as Period)}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Period" />
                </SelectTrigger>
                <SelectContent>
                  {PERIODS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {boardLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
                </div>
              ) : boardRows.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-8">
                  No leaderboard entries for this period yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {boardRows.map((row, i) => (
                    <div
                      key={`${row.user.id}-${i}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-gray-100 bg-gray-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                            row.rank === 1
                              ? "bg-yellow-100 text-yellow-700"
                              : row.rank === 2
                                ? "bg-gray-200 text-gray-700"
                                : row.rank === 3
                                  ? "bg-orange-100 text-orange-700"
                                  : "bg-violet-50 text-violet-600"
                          }`}
                        >
                          {row.rank === 1 ? <Crown className="w-4 h-4" /> : row.rank}
                        </span>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{row.user?.name || "Unknown"}</div>
                          <div className="text-xs text-gray-500">{row.quizzes_completed} quizzes completed</div>
                        </div>
                      </div>
                      <div className="text-sm font-bold text-violet-700">{row.total_xp.toLocaleString()} XP</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
