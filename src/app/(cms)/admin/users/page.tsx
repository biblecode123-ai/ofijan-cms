
"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { userApi, planApi, type User, type Plan } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { useAdminUsersPage } from "@/lib/contexts/admin-data-context";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Loader2, Plus, Search, Shield, Users, GraduationCap, Edit3, MoreHorizontal, Power, PowerOff } from "lucide-react";
import { getUserRoleSlug, getRobustRoleSlug } from "@/lib/utils";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "@/lib/charts";

type UserRole = "admin" | "encoder" | "teacher" | "student";
type UserTab = UserRole | "premium" | "all";

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  // Use centralized admin data context for consistent data
  const { users, stats, byRole, loading, error, refetch, categories } = useAdminUsersPage();
  
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<UserTab>("all");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  
  // Create user dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    role: "encoder" as UserRole,
    must_change_password: true,
  });

  // Filter users by role or premium status
  // Return already filtered/paginated users from fetchUsers
  const getUsersByRole = (tab: UserTab) => {
    return allUsers;
  };

  const fetchPlans = async () => {
    try {
      const response = await planApi.getAdminAll() as any;
      if (response && response.plans && Array.isArray(response.plans)) {
        setPlans(response.plans);
      } else if (Array.isArray(response)) {
        setPlans(response);
      }
    } catch (err) {
      console.error("Failed to fetch subscription plans:", err);
    }
  };

  // Fetch subscription plans
  useEffect(() => {
    async function loadPlans() {
      try {
        const response = await planApi.getAdminAll() as any;
        if (response && response.plans && Array.isArray(response.plans)) {
          setPlans(response.plans);
        } else if (Array.isArray(response)) {
          setPlans(response);
        }
      } catch (err) {
        console.error("Failed to fetch subscription plans:", err);
      }
    }
    loadPlans();
  }, []);

  // Sync context users with local state for pagination
  useEffect(() => {
    // Apply role and search filters to the centralized data
    let filteredUsers = [...users];
    
    if (activeTab !== "all") {
      if (activeTab === "premium") {
        filteredUsers = filteredUsers.filter(user => user.is_premium);
      } else {
        filteredUsers = filteredUsers.filter(user => getRobustRoleSlug(user) === activeTab);
      }
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredUsers = filteredUsers.filter(
        (user) =>
          user.name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query)
      );
    }
    
    // Calculate pagination
    const total = filteredUsers.length;
    const totalPages = Math.ceil(total / pagination.limit) || 1;
    const start = (pagination.page - 1) * pagination.limit;
    const end = start + pagination.limit;
    const paginatedUsers = filteredUsers.slice(start, end);
    
    setAllUsers(paginatedUsers);
    setPagination(prev => ({
      ...prev,
      total,
      totalPages,
    }));
  }, [users, activeTab, searchQuery, pagination.page, pagination.limit]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on search
  };

  const handleViewAll = () => {
    setPagination(prev => ({ ...prev, limit: 1000 })); // Load all users
    refetch();
  };

  const handleDeleteUser = async (user: User) => {
    if (!confirm(`Are you sure you want to delete ${user.name}?`)) return;
    
    try {
      await userApi.delete(user.id);
      toast.success("User deleted successfully");
      // Force refresh data in cache
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      await refetch();
      // Reset to first page to see changes
      setPagination(prev => ({ ...prev, page: 1 }));
    } catch (err) {
      toast.error("Failed to delete user");
    }
  };

  const handleToggleUserStatus = async (user: User) => {
    try {
      if (user.is_active) {
        await userApi.deactivate(user.id);
        toast.success("User deactivated successfully");
      } else {
        await userApi.activate(user.id);
        toast.success("User activated successfully");
      }
      // Force refresh data in cache
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      await refetch();
    } catch (err) {
      toast.error(`Failed to ${user.is_active ? "deactivate" : "activate"} user`);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newUser.name || !newUser.email || !newUser.password) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (newUser.password !== newUser.password_confirmation) {
      toast.error("Passwords do not match");
      return;
    }

    if (newUser.password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    try {
      setIsCreating(true);
      // Map role to numeric ID as fallback for backend
      const roleMap: Record<string, number> = { admin: 1, teacher: 2, encoder: 3 };
      const payload = {
        ...newUser,
        role_id: roleMap[newUser.role] || undefined
      };
      await userApi.create(payload);
      toast.success("User created successfully");
      setIsCreateDialogOpen(false);
      setNewUser({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
        role: "encoder",
        must_change_password: true,
      });
      // Force refresh data in cache
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      await refetch();
      // Reset to first page to see the new user
      setPagination(prev => ({ ...prev, page: 1 }));
    } catch (err: any) {
      toast.error(err.message || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Name",
      render: (user) => (
        <div className="flex items-center gap-2 font-medium text-slate-900">
          {safeRender(user.name)}
          {user.is_premium && (
            <div className="flex items-center justify-center h-4 w-4 bg-amber-100 rounded-full" title="Premium User">
              <Plus className="h-3 w-3 text-amber-600 rotate-45" />
            </div>
          )}
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (user) => <div className="text-slate-600">{safeRender(user.email)}</div>,
    },
    {
      key: "role",
      header: "Role",
      render: (user) => (
        <Badge variant="outline" className="capitalize">
          {safeRender(user.role || user.user_type || user.type || 'unknown')}
        </Badge>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (user) => (
        <Badge variant={user.is_active ? "default" : "secondary"}>
          {user.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "subscription_plan",
      header: "Premium",
      render: (user) => {
        if (!user.is_premium) return <div className="text-slate-400">-</div>;
        const plan = plans.find(p => p.id === user.subscription_plan_id);
        return (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
            {safeRender(plan?.name || "Premium")}
          </Badge>
        );
      },
    },
    {
      key: "created_at",
      header: "Joined",
      render: (user) => (
        <div className="text-slate-600">
          {user.created_at ? new Date(user.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (user) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleToggleUserStatus(user)}
            title={user.is_active ? "Deactivate user" : "Activate user"}
          >
            {user.is_active ? (
              <PowerOff className="h-4 w-4 text-orange-500" />
            ) : (
              <Power className="h-4 w-4 text-green-500" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  const roleConfig = {
    all: {
      label: "All Users",
      icon: Users,
      description: "Complete list of all registered users",
      color: "bg-slate-500",
    },
    admin: {
      label: "Admins",
      icon: Shield,
      description: "System administrators with full access",
      color: "bg-red-500",
    },
    teacher: {
      label: "Teachers",
      icon: GraduationCap,
      description: "Instructors who can manage courses and students",
      color: "bg-purple-500",
    },
    encoder: {
      label: "Encoders",
      icon: Edit3,
      description: "Content creators who can manage questions and exams",
      color: "bg-blue-500",
    },
    student: {
      label: "Students",
      icon: GraduationCap,
      description: "Users who can take exams and quizzes",
      color: "bg-green-500",
    },
    premium: {
      label: "Premium Users",
      icon: Users,
      description: "Users with premium subscription and full access",
      color: "bg-amber-500",
    },
  };

  const paginatedData = allUsers;
  const total = pagination.total;
  const totalPages = pagination.totalPages;

  // Use centralized stats from context for accurate KPI counts (consistent with dashboard)
  const userStats = stats;

  // Chart data - use byRole from context
  const rolePieData = [
    { name: 'Students', value: byRole.student, color: '#10B981' },
    { name: 'Teachers', value: byRole.teacher, color: '#8B5CF6' },
    { name: 'Encoders', value: byRole.encoder, color: '#3B82F6' },
    { name: 'Admins', value: byRole.admin, color: '#EF4444' },
  ].filter(d => d.value > 0);

  const statusBarData = [
    { name: 'Active', value: stats.active, fill: '#10B981' },
    { name: 'Inactive', value: stats.inactive, fill: '#94A3B8' },
  ];

  // Show loading state - check loading.isLoading first
  if (loading.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading users...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error.hasError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <div className="text-center">
          <p className="text-red-500 mb-2">{error.message || "Failed to load users"}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <Loader2 className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* User Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-xs font-medium">Total Users</p>
                <p className="text-2xl font-bold">{safeRender(userStats.total)}</p>
              </div>
              <Users className="h-8 w-8 text-green-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-xs font-medium">Students</p>
                <p className="text-2xl font-bold">{safeRender(byRole.student)}</p>
              </div>
              <GraduationCap className="h-8 w-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-xs font-medium">Premium</p>
                <p className="text-2xl font-bold">{safeRender(userStats.premium)}</p>
              </div>
              <Shield className="h-8 w-8 text-amber-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-xs font-medium">Active</p>
                <p className="text-2xl font-bold">{safeRender(userStats.active)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-purple-200">{Math.round((userStats.active / userStats.total) * 100) || 0}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">User Distribution by Role</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rolePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {rolePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Active vs Inactive Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusBarData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {statusBarData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-slate-500">Manage system users and their roles</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create User
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>
                Create a new admin or encoder account. Students can register themselves through the public registration page.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateUser}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    placeholder="John Doe"
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="john@example.com"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="role">Role</Label>
                  <select
                    id="role"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                  >
                    <option value="encoder">Encoder</option>
                    <option value="admin">Admin</option>
                    <option value="teacher">Teacher</option>
                  </select>
                </div>
                <div className="flex items-center space-x-2 py-2">
                  <input
                    type="checkbox"
                    id="must_change_password"
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    checked={newUser.must_change_password}
                    onChange={(e) => setNewUser({ ...newUser, must_change_password: e.target.checked })}
                  />
                  <Label htmlFor="must_change_password" className="text-sm font-normal cursor-pointer">
                    User must change password on first login
                  </Label>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Minimum 8 characters"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required
                    minLength={8}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password_confirmation">Confirm Password</Label>
                  <Input
                    id="password_confirmation"
                    type="password"
                    placeholder="Confirm password"
                    value={newUser.password_confirmation}
                    onChange={(e) => setNewUser({ ...newUser, password_confirmation: e.target.value })}
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create User"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="mb-6 flex items-center gap-4">
        <Input
          placeholder="Search users by name or email..."
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="max-w-md"
        />
        {pagination.total > pagination.limit && (
          <Button
            variant="outline"
            onClick={handleViewAll}
            className="text-sm"
          >
            View All {pagination.total} Users
          </Button>
        )}
      </div>

      {/* Role Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value as UserTab);
          setPagination(prev => ({ ...prev, page: 1, limit: 10 })); // Reset to first page and 10 limit on tab change
        }}
      >
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="all" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            All Users ({stats.total || 0})
          </TabsTrigger>
          <TabsTrigger value="admin" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Admins ({byRole.admin || 0})
          </TabsTrigger>
          <TabsTrigger value="teacher" className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" />
            Teachers ({byRole.teacher || 0})
          </TabsTrigger>
          <TabsTrigger value="encoder" className="flex items-center gap-2">
            <Edit3 className="h-4 w-4" />
            Encoders ({byRole.encoder || 0})
          </TabsTrigger>
          <TabsTrigger value="student" className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" />
            Students ({byRole.student || 0})
          </TabsTrigger>
          <TabsTrigger value="premium" className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-amber-500 rotate-45" />
            Premium ({stats.premium || 0})
          </TabsTrigger>
        </TabsList>

        {(Object.keys(roleConfig) as UserTab[]).map((tab) => (
          <TabsContent key={tab} value={tab} className="mt-6">
            <AdminDataTable
              title={roleConfig[tab].label}
              description={roleConfig[tab].description}
              columns={columns}
              data={tab === activeTab ? allUsers : []}
              loading={loading.isLoading}
              error={error.hasError ? error.message : undefined}
              pagination={{
                ...pagination,
                total,
                totalPages,
              }}
              onPageChange={(page) => setPagination({ ...pagination, page })}
              onSearch={handleSearch}
              searchPlaceholder={`Search ${roleConfig[tab].label.toLowerCase()}...`}
              onAdd={undefined}
              addLabel=""
              onDelete={handleDeleteUser}
              emptyMessage={`No ${roleConfig[tab].label.toLowerCase()} found`}
            />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
