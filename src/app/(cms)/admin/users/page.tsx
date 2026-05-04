
"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo, memo } from "react";
import { useRouter } from "next/navigation";
import { userApi, planApi, type User, type Plan } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Loader2, Plus, Search, Shield, Users, GraduationCap, Edit3, Power, PowerOff, RefreshCw } from "lucide-react";
import { getRobustRoleSlug } from "@/lib/utils";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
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

interface UserStats {
  total: number;
  byRole: Record<string, number>;
  premium: number;
}

// Memoized user row component for better performance
const UserRow = memo(({ user, onToggleStatus }: { user: User; onToggleStatus: (id: string | number, active: boolean) => void }) => {
  const role = getRobustRoleSlug(user);
  const isActive = user.is_active !== false;
  
  return (
    <tr className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold">
            {user.name?.charAt(0).toUpperCase() || "?"}
          </div>
          <div>
            <p className="font-medium text-slate-900">{safeRender(user.name)}</p>
            <p className="text-sm text-slate-500">{safeRender(user.email)}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <Badge className={`
          ${role === 'admin' ? 'bg-red-100 text-red-700' : ''}
          ${role === 'teacher' ? 'bg-purple-100 text-purple-700' : ''}
          ${role === 'encoder' ? 'bg-blue-100 text-blue-700' : ''}
          ${role === 'student' ? 'bg-green-100 text-green-700' : ''}
        `}>
          {role.charAt(0).toUpperCase() + role.slice(1)}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <Badge variant={user.is_premium ? "default" : "secondary"} className={user.is_premium ? "bg-amber-100 text-amber-700 hover:bg-amber-100" : ""}>
          {user.is_premium ? "Premium" : "Free"}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-1 text-sm ${isActive ? 'text-emerald-600' : 'text-slate-400'}`}>
          {isActive ? <Power className="w-4 h-4" /> : <PowerOff className="w-4 h-4" />}
          {isActive ? "Active" : "Inactive"}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleStatus(user.id, !isActive)}
            className={isActive ? "text-slate-400 hover:text-red-600" : "text-slate-400 hover:text-emerald-600"}
          >
            {isActive ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
          </Button>
          <Button variant="ghost" size="sm" className="text-slate-400 hover:text-blue-600">
            <Edit3 className="w-4 h-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
});
UserRow.displayName = "UserRow";

// Skeleton loader for table rows
const TableSkeleton = memo(({ rows = 5 }: { rows?: number }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="border-b border-slate-100">
        <td className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
        </td>
        <td className="px-4 py-3"><Skeleton className="h-6 w-20" /></td>
        <td className="px-4 py-3"><Skeleton className="h-6 w-16" /></td>
        <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
        <td className="px-4 py-3 text-right"><Skeleton className="h-8 w-20 ml-auto" /></td>
      </tr>
    ))}
  </>
));
TableSkeleton.displayName = "TableSkeleton";

export default function AdminUsersPage() {
  const router = useRouter();
  
  // Server-side pagination state
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Local state for all users (fetched directly to ensure we get all data for accurate counts)
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allUsersLoading, setAllUsersLoading] = useState(true);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeTab, setActiveTab] = useState<UserTab>("all");
  const [sortBy, setSortBy] = useState<string>("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  
  const [plans, setPlans] = useState<Plan[]>([]);
  const [stats, setStats] = useState<UserStats>({ total: 0, byRole: {}, premium: 0 });
  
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

  // Abort controller for cancelling requests
  const abortControllerRef = useRef<AbortController | null>(null);

  // Debounced search
  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1); // Reset to first page on search
    }, 300),
    []
  );

  // Handle search input change
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    debouncedSetSearch(value);
  }, [debouncedSetSearch]);

  // Fetch users with server-side pagination
  const fetchUsers = useCallback(async () => {
    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setIsFetching(true);
    if (users.length === 0) setIsLoading(true);
    setError(null);

    try {
      const roleFilter = activeTab !== "all" && activeTab !== "premium" ? activeTab : undefined;
      const isPremium = activeTab === "premium" ? true : undefined;

      // Check cache first
      const cacheKey = `users_${currentPage}_${pageSize}_${debouncedSearch}_${roleFilter}_${sortBy}_${sortOrder}`;
      const cached = apiCache.get<any>("users", { page: currentPage, limit: pageSize, search: debouncedSearch, role: roleFilter });
      
      if (cached && !isFetching) {
        setUsers(cached.data || []);
        setTotalItems(cached.meta?.total || cached.total || 0);
        setTotalPages(cached.meta?.last_page || Math.ceil((cached.total || 0) / pageSize) || 1);
        setIsLoading(false);
        setIsFetching(false);
        return;
      }

      const response = await userApi.getAll({
        page: currentPage,
        limit: pageSize,
        ...(debouncedSearch && { q: debouncedSearch }),
        ...(roleFilter && { role: roleFilter }),
      });

      const responseData = response?.data || response;
      const userList = Array.isArray(responseData) ? responseData : (responseData?.data || []);
      const meta = responseData?.meta || response?.meta || {};

      setUsers(userList);
      setTotalItems(meta.total || userList.length);
      setTotalPages(meta.last_page || Math.ceil((meta.total || userList.length) / pageSize) || 1);

      // Cache the response
      apiCache.set("users", responseData, { page: currentPage, limit: pageSize, search: debouncedSearch, role: roleFilter }, 30000);
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setError(err.message || "Failed to fetch users");
        console.error("[Users] Fetch error:", err);
      }
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, activeTab, sortBy, sortOrder]);

  // Fetch all users for accurate stats
  const fetchAllUsers = useCallback(async () => {
    try {
      setAllUsersLoading(true);
      const allUsersData = await userApi.getAllNoPagination();
      const usersArray = Array.isArray(allUsersData) ? allUsersData : ((allUsersData as any)?.data || []);
      
      console.log("[Admin Users] Fetched all users:", usersArray.length);
      setAllUsers(usersArray);
      
      // Calculate stats from actual data
      const byRole: Record<string, number> = {};
      let premiumCount = 0;
      
      usersArray.forEach((user: User) => {
        const role = getRobustRoleSlug(user);
        byRole[role] = (byRole[role] || 0) + 1;
        if (user.is_premium) premiumCount++;
      });
      
      const newStats: UserStats = {
        total: usersArray.length,
        byRole,
        premium: premiumCount,
      };
      
      setStats(newStats);
      apiCache.set("userStats", newStats, {}, 60000);
    } catch (err) {
      console.error("[Admin Users] Failed to fetch all users:", err);
    } finally {
      setAllUsersLoading(false);
    }
  }, []);

  // Fetch plans once
  useEffect(() => {
    const loadPlans = async () => {
      try {
        const cached = apiCache.get<Plan[]>("plans", {});
        if (cached) {
          setPlans(cached);
          return;
        }

        const response = await planApi.getAdminAll() as any;
        const planList = response?.plans || (Array.isArray(response) ? response : []);
        setPlans(planList);
        apiCache.set("plans", planList, {}, 300000); // Cache for 5 minutes
      } catch (err) {
        console.error("[Users] Plans fetch error:", err);
      }
    };
    loadPlans();
  }, []);

  // Fetch users when dependencies change
  useEffect(() => {
    fetchUsers();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchUsers]);

  // Initial fetch of all users for accurate stats
  useEffect(() => {
    fetchAllUsers();
  }, [fetchAllUsers]);


  // Handle tab change
  const handleTabChange = useCallback((tab: UserTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    // Clear cache when filter changes
    apiCache.invalidatePattern("users");
  }, []);

  // Handler functions
  const handleDeleteUser = async (user: User) => {
    if (!confirm(`Are you sure you want to delete ${user.name}?`)) return;
    
    try {
      await userApi.delete(user.id);
      toast.success("User deleted successfully");
      // Clear cache and refresh
      apiCache.invalidatePattern("users");
      apiCache.invalidate("userStats", {});
      await fetchUsers();
      await fetchAllUsers();
    } catch (err) {
      toast.error("Failed to delete user");
    }
  };

  const handleToggleUserStatus = async (userId: string | number, newStatus: boolean) => {
    try {
      if (newStatus) {
        await userApi.activate(String(userId));
        toast.success("User activated successfully");
      } else {
        await userApi.deactivate(String(userId));
        toast.success("User deactivated successfully");
      }
      // Clear cache and refresh
      apiCache.invalidatePattern("users");
      apiCache.invalidate("userStats", {});
      await fetchUsers();
      await fetchAllUsers();
    } catch (err) {
      toast.error(`Failed to ${newStatus ? "activate" : "deactivate"} user`);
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
      // Clear cache and refresh
      apiCache.invalidatePattern("users");
      apiCache.invalidate("userStats", {});
      setCurrentPage(1);
      await fetchUsers();
      await fetchAllUsers();
    } catch (err: any) {
      toast.error(err.message || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    apiCache.invalidatePattern("users");
    apiCache.invalidate("userStats", {});
    await fetchUsers();
    await fetchAllUsers();
  }, [fetchUsers, fetchAllUsers]);

  // Memoized stats cards data
  const statsCards = useMemo(() => [
    { label: "Total Users", value: stats.total, color: "bg-blue-500", icon: Users },
    { label: "Students", value: stats.byRole?.student || 0, color: "bg-green-500", icon: GraduationCap },
    { label: "Teachers", value: stats.byRole?.teacher || 0, color: "bg-purple-500", icon: Shield },
    { label: "Premium", value: stats.premium, color: "bg-amber-500", icon: Users },
  ], [stats]);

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

  // Chart data
  const rolePieData = useMemo(() => [
    { name: 'Students', value: stats.byRole?.student || 0, color: '#10B981' },
    { name: 'Teachers', value: stats.byRole?.teacher || 0, color: '#8B5CF6' },
    { name: 'Encoders', value: stats.byRole?.encoder || 0, color: '#3B82F6' },
    { name: 'Admins', value: stats.byRole?.admin || 0, color: '#EF4444' },
  ].filter(d => d.value > 0), [stats.byRole]);

  const statusBarData = useMemo(() => [
    { name: 'Active', value: totalItems - (stats.byRole?.inactive || 0), fill: '#10B981' },
    { name: 'Inactive', value: stats.byRole?.inactive || 0, fill: '#94A3B8' },
  ], [totalItems, stats.byRole]);

  // Loading state
  if (isLoading && users.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-24">
              <CardContent className="p-4">
                <Skeleton className="h-8 w-20 mb-2" />
                <Skeleton className="h-4 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-6">
            <TableSkeleton rows={10} />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
          <p className="text-slate-500">Manage system users, roles, and permissions</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setIsCreateDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* User Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statsCards.map((stat, i) => (
          <Card key={i} className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-medium">{stat.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value.toLocaleString()}</p>
                </div>
                <div className={`h-10 w-10 rounded-lg ${stat.color.replace('bg-', 'bg-opacity-10 ')} ${stat.color.replace('bg-', 'bg-')} flex items-center justify-center`}>
                  <stat.icon className={`h-5 w-5 ${stat.color.replace('bg-', 'text-')}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">User Distribution by Role</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rolePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {rolePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">Active vs Inactive Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusBarData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "#fff", 
                      border: "1px solid #e2e8f0", 
                      borderRadius: "8px"
                    }}
                  />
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

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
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

      {/* Search and Controls */}
      <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search users by name or email..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <PageSizeSelector value={pageSize} onChange={setPageSize} />
        </div>
      </div>

      {/* Role Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => handleTabChange(value as UserTab)}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="all" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            All ({stats.total.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="admin" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Admins ({(stats.byRole?.admin || 0).toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="teacher" className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" />
            Teachers ({(stats.byRole?.teacher || 0).toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="encoder" className="flex items-center gap-2">
            <Edit3 className="h-4 w-4" />
            Encoders ({(stats.byRole?.encoder || 0).toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="student" className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" />
            Students ({(stats.byRole?.student || 0).toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="premium" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Premium ({stats.premium.toLocaleString()})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6 space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">{roleConfig[activeTab].label}</CardTitle>
                <CardDescription>{roleConfig[activeTab].description}</CardDescription>
              </div>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create User
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {error && (
                <div className="p-4 text-center">
                  <p className="text-red-500 mb-2">{error}</p>
                  <Button variant="outline" size="sm" onClick={handleRefresh}>
                    Retry
                  </Button>
                </div>
              )}
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">User</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Role</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Plan</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Status</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <TableSkeleton rows={pageSize} />
                    ) : users.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          No users found
                        </td>
                      </tr>
                    ) : (
                      users.map((user) => (
                        <UserRow 
                          key={user.id} 
                          user={user} 
                          onToggleStatus={handleToggleUserStatus}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="p-4 border-t border-slate-100">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                  totalItems={totalItems}
                  pageSize={pageSize}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
