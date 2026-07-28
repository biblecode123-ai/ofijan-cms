"use client";

import React, { useEffect, useState, useCallback, useMemo, memo } from "react";
import { userApi, planApi, collegeApi, departmentApi, type User, type Plan, type College, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  MoreHorizontal, 
  Plus, 
  Search, 
  Users, 
  GraduationCap, 
  Shield, 
  UserPlus, 
  RefreshCw, 
  Power, 
  PowerOff, 
  Edit3, 
  Trash2,
  Filter,
  Crown,
  Loader2,
  User as UserIcon,
  FileKey,
  Copy,
  Check,
  Lock,
  RotateCcw,
  Info,
  BadgePercent,
  DollarSign,
  Gift,
  Hash,
  Building2,
  BookCheck,
  GitBranch,
  KeyRound,
  Eye,
  Settings2,
  UserCog,
  University
} from "lucide-react";
import { getRobustRoleSlug } from "@/lib/utils";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";
import { SectionHeader } from "@/components/ui/section-header";

type UserRole = "admin" | "encoder" | "teacher" | "student" | "promoter";

interface UserStats {
  total: number;
  byRole: Record<string, number>;
  premium: number;
}

// Memoized user row component
const UserRow = memo(({ 
  user, 
  onToggleStatus,
  onDelete
}: { 
  user: User; 
  onToggleStatus: (id: string | number, active: boolean) => void;
  onDelete: (user: User) => void;
}) => {
  const role = getRobustRoleSlug(user);
  const isActive = user.is_active !== false;
  
  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-red-50 text-red-700 border-red-100";
      case "teacher": return "bg-purple-50 text-purple-700 border-purple-100";
      case "encoder": return "bg-blue-50 text-blue-700 border-blue-100";
      default: return "bg-green-50 text-green-700 border-green-100";
    }
  };

  return (
    <TableRow className="group hover:bg-slate-50/50 transition-colors">
      <TableCell className="py-3 px-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="h-9 w-9 border border-slate-100 shrink-0">
            <AvatarFallback className="bg-slate-100 text-[#594fb6] font-semibold text-xs">
              {user.name?.charAt(0).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-slate-900 leading-none mb-1 truncate">{safeRender(user.name)}</span>
            <span className="text-xs text-slate-500 leading-none truncate">{safeRender(user.email)}</span>
          </div>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        <Badge variant="outline" className={cn("font-medium capitalize px-2 py-0", getRoleColor(role))}>
          {role}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        {user.is_premium ? (
          <Badge className="bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-50 font-medium px-2 py-0">
            <Crown className="w-3 h-3 mr-1" />
            Premium
          </Badge>
        ) : (
          <Badge variant="outline" className="text-slate-500 font-normal px-2 py-0 border-slate-200">
            Free
          </Badge>
        )}
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        <div className="flex items-center gap-2">
          <div className={cn("h-1.5 w-1.5 rounded-full", isActive ? "bg-emerald-500" : "bg-slate-300")} />
          <span className={cn("text-xs font-medium", isActive ? "text-emerald-700" : "text-slate-500")}>
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 text-right sticky right-0 bg-white z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl shadow-lg border-slate-200">
            <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Actions</DropdownMenuLabel>
            <DropdownMenuItem className="cursor-pointer focus:bg-slate-50">
              <Edit3 className="mr-2 h-4 w-4 text-slate-400" /> Edit Profile
            </DropdownMenuItem>
            <DropdownMenuItem 
              className={cn("cursor-pointer focus:bg-slate-50", isActive ? "text-red-600 focus:text-red-600" : "text-emerald-600 focus:text-emerald-600")}
              onClick={() => onToggleStatus(user.id, !isActive)}
            >
              {isActive ? (
                <><PowerOff className="mr-2 h-4 w-4" /> Suspend User</>
              ) : (
                <><Power className="mr-2 h-4 w-4" /> Activate User</>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-slate-100" />
            <DropdownMenuItem 
              className="text-red-600 focus:text-red-600 cursor-pointer focus:bg-red-50"
              onClick={() => onDelete(user)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete User
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
});
UserRow.displayName = "UserRow";

const TableSkeleton = memo(({ rows = 5 }: { rows?: number }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <TableRow key={i}>
        <TableCell className="py-3 px-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full shrink-0" />
            <div className="space-y-2 min-w-0 flex-1">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </TableCell>
        <TableCell className="py-3 px-4 hidden md:table-cell"><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
        <TableCell className="py-3 px-4 hidden md:table-cell"><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
        <TableCell className="py-3 px-4 hidden md:table-cell">
          <div className="flex items-center gap-2">
            <Skeleton className="h-1.5 w-1.5 rounded-full" />
            <Skeleton className="h-3 w-12" />
          </div>
        </TableCell>
        <TableCell className="py-3 px-4 text-right sticky right-0 bg-white z-10"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
      </TableRow>
    ))}
  </>
));
TableSkeleton.displayName = "TableSkeleton";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [stats, setStats] = useState<UserStats>({ total: 0, byRole: {}, premium: 0 });
  
  // Pagination & Filtering
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    role: "all",
    plan: "all"
  });

  // Create user dialog
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    role: "encoder" as UserRole,
    must_change_password: true,
    commission_rate: 10,
    college_id: 0,
    department_id: 0,
    permissions: [] as string[],
  });
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingCollegeData, setLoadingCollegeData] = useState(false);

  const generatePassword = () => {
    const length = 14;
    const charset = {
      upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      lower: "abcdefghijklmnopqrstuvwxyz",
      number: "0123456789",
      symbol: "@$!%*?&"
    };
    let password = "";
    password += charset.upper.charAt(Math.floor(Math.random() * charset.upper.length));
    password += charset.lower.charAt(Math.floor(Math.random() * charset.lower.length));
    password += charset.number.charAt(Math.floor(Math.random() * charset.number.length));
    password += charset.symbol.charAt(Math.floor(Math.random() * charset.symbol.length));
    const allChars = Object.values(charset).join("");
    for (let i = 0; i < length - 4; i++) {
      password += allChars.charAt(Math.floor(Math.random() * allChars.length));
    }
    password = password.split('').sort(() => 0.5 - Math.random()).join('');
    setNewUser((prev) => ({ ...prev, password, password_confirmation: password }));
  };

  // Debounced search
  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 400),
    []
  );

  const fetchUsers = useCallback(async () => {
    setIsFetching(true);
    if (users.length === 0) setIsLoading(true);

    try {
      let roleParam = filters.role;
      if (filters.plan === "premium") roleParam = "premium";

      const response = await userApi.getAll({
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
        role: roleParam !== "all" ? roleParam : undefined,
      });

      const responseData = response?.data || response;
      const userList = Array.isArray(responseData) ? responseData : (responseData?.data || []);
      const meta = responseData?.meta || response?.meta || {};

      setUsers(userList);
      setTotalItems(meta.total || userList.length);
      setTotalPages(meta.last_page || Math.ceil((meta.total || userList.length) / pageSize) || 1);
    } catch (err) {
      console.error("[Users] Fetch error:", err);
      toast.error("Failed to load users");
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await userApi.getStats();
      const statsData = response?.data || response;
      if (statsData) {
        setStats({
          total: statsData.total || 0,
          byRole: statsData.byRole || {},
          premium: statsData.premium || 0,
        });
      }
    } catch (err) {
      console.error("[Users] Stats error:", err);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("users");
    await Promise.all([fetchUsers(), fetchStats()]);
    toast.success("Data refreshed");
  };

  const handleToggleStatus = async (userId: string | number, newStatus: boolean) => {
    try {
      if (newStatus) {
        await userApi.activate(String(userId));
      } else {
        await userApi.deactivate(String(userId));
      }
      toast.success(`User ${newStatus ? "activated" : "suspended"} successfully`);
      fetchUsers();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  const handleDeleteUser = async (user: User) => {
    if (!confirm(`Are you sure you want to delete ${user.name}?`)) return;
    try {
      await userApi.delete(user.id);
      toast.success("User deleted");
      fetchUsers();
      fetchStats();
    } catch (err) {
      toast.error("Failed to delete user");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.email) {
      toast.error("Please fill in all required fields");
      return;
    }
    if (newUser.role === "teacher" && (!newUser.college_id || !newUser.department_id)) {
      toast.error("Please select a college and department for the teacher.");
      return;
    }
    if (newUser.role === "admin" && newUser.permissions.length === 0) {
      toast.error("Please select at least one permission scope for the admin.");
      return;
    }
    if (!newUser.password) generatePassword();
    try {
      setIsCreating(true);
      const payload = { ...newUser };
      if (payload.role !== "promoter") {
        delete (payload as any).commission_rate;
      }
      if (payload.role !== "teacher") {
        delete (payload as any).college_id;
        delete (payload as any).department_id;
      }
      if (payload.role !== "admin") {
        delete (payload as any).permissions;
      }
      await userApi.create(payload);
      toast.success("User created successfully");
      setIsCreateDialogOpen(false);
      setNewUser({
        name: "", email: "", password: "", password_confirmation: "",
        role: "encoder", must_change_password: true, commission_rate: 10, college_id: 0, department_id: 0, permissions: [],
      });
      fetchUsers();
      fetchStats();
    } catch (err: any) {
      toast.error(err.message || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  useEffect(() => {
    if (isCreateDialogOpen && !newUser.password) generatePassword();
  }, [isCreateDialogOpen]);

  // Fetch colleges when create dialog opens
  useEffect(() => {
    if (isCreateDialogOpen) {
      setLoadingCollegeData(true);
      Promise.all([
        collegeApi.getAll().catch(() => []),
      ]).then(([collegesData]) => {
        const extractArray = (res: any): College[] => {
          if (!res) return [];
          if (Array.isArray(res)) return res;
          if (res.data && Array.isArray(res.data)) return res.data;
          return [];
        };
        setColleges(extractArray(collegesData));
      }).finally(() => setLoadingCollegeData(false));
    }
  }, [isCreateDialogOpen]);

  // Fetch departments when college_id changes (for teacher role)
  useEffect(() => {
    if (isCreateDialogOpen && newUser.role === "teacher" && newUser.college_id > 0) {
      departmentApi.getByCollege(newUser.college_id).then((res: any) => {
        const extractArray = (d: any): Department[] => {
          if (!d) return [];
          if (Array.isArray(d)) return d;
          if (d.data && Array.isArray(d.data)) return d.data;
          return [];
        };
        setDepartments(extractArray(res));
      }).catch(() => setDepartments([]));
    } else {
      setDepartments([]);
    }
  }, [isCreateDialogOpen, newUser.college_id, newUser.role]);

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Users</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Manage users, roles, and permissions</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh} 
            disabled={isFetching}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
            Refresh
          </Button>
          <Button 
            size="sm" 
            onClick={() => setIsCreateDialogOpen(true)}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white shadow-sm h-9 px-4 rounded-lg font-semibold border-none"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
        {[
          { label: "Total Users", value: stats.total, icon: Users, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Students", value: stats.byRole?.student || 0, icon: GraduationCap, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Teachers", value: stats.byRole?.teacher || 0, icon: Shield, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Encoders", value: stats.byRole?.encoder || 0, icon: FileKey, color: "text-violet-600", bg: "bg-violet-50" },
          { label: "Premium", value: stats.premium, icon: Crown, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{stat.label}</p>
              <p className="text-xl font-bold text-slate-900 leading-tight truncate">
                {stat.value.toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Unified Filter Bar (Sticky) */}
      <div className="sticky top-0 z-20 bg-[#f9fafb]/90 backdrop-blur-md pt-2 pb-4 -mx-1 px-1">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-2 flex flex-col md:flex-row items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                debouncedSetSearch(e.target.value);
              }}
              className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 focus-visible:border-[#594fb6]/50 rounded-lg text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Select 
              value={filters.role} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, role: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Role" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="admin">Admins</SelectItem>
                <SelectItem value="teacher">Teachers</SelectItem>
                <SelectItem value="encoder">Encoders</SelectItem>
                <SelectItem value="promoter">Promoters</SelectItem>
                <SelectItem value="student">Students</SelectItem>
              </SelectContent>
            </Select>

            <Select 
              value={filters.plan} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, plan: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <SelectValue placeholder="Plan" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Plans</SelectItem>
                <SelectItem value="free">Free Plan</SelectItem>
                <SelectItem value="premium">Premium Plan</SelectItem>
              </SelectContent>
            </Select>

            <div className="h-6 w-px bg-slate-100 mx-1 hidden md:block" />

            <PageSizeSelector 
              value={pageSize} 
              onChange={(val) => {
                setPageSize(val);
                setCurrentPage(1);
              }} 
            />
          </div>
        </div>

        {/* Quick Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 mt-3 overflow-x-auto pb-1 scrollbar-hide">
          {[
            { id: "all", label: "All" },
            { id: "student", label: "Students" },
            { id: "teacher", label: "Teachers" },
            { id: "encoder", label: "Encoders" },
            { id: "promoter", label: "Promoters" },
            { id: "admin", label: "Admins" },
            { id: "premium", label: "Premium" },
          ].map((chip) => {
            const isActive = chip.id === "premium" ? filters.plan === "premium" : (filters.role === chip.id && filters.plan === "all");
            return (
              <button
                key={chip.id}
                onClick={() => {
                  if (chip.id === "premium") {
                    setFilters({ ...filters, plan: "premium", role: "all" });
                  } else {
                    setFilters({ ...filters, role: chip.id, plan: "all" });
                  }
                  setCurrentPage(1);
                }}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border",
                  isActive 
                    ? "bg-[#594fb6] text-white border-[#594fb6] shadow-sm" 
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto relative">
          {/* Fade indicator for horizontal scroll */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white/80 to-transparent z-10" />
          <Table className="min-w-[500px] md:min-w-[760px]">
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">User</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 hidden md:table-cell">Role</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 hidden md:table-cell">Plan</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 hidden md:table-cell">Status</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 sticky right-0 bg-slate-50/50 z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                  <span className="sr-only md:not-sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableSkeleton rows={10} />
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <UserIcon className="h-8 w-8 text-slate-300" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-900 font-bold">No users found</p>
                        <p className="text-slate-500 text-xs">Try adjusting your filters or search query.</p>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-8 rounded-lg text-xs"
                        onClick={() => {
                          setFilters({ role: "all", plan: "all" });
                          setSearchQuery("");
                          setDebouncedSearch("");
                        }}
                      >
                        Reset filters
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <UserRow 
                    key={user.id} 
                    user={user} 
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleDeleteUser}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              className="justify-center sm:justify-between"
            />
          </div>
        )}
      </div>

      {/* Create User Dialog — Enhanced like standalone page */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[700px] p-0 rounded-[2rem] overflow-hidden border-none shadow-2xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="bg-gradient-to-br from-[#594fb6] to-[#4a41a0] p-8 text-white">
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2 rounded-xl bg-white/15 backdrop-blur-sm">
                <UserPlus className="h-6 w-6" />
              </div>
              <DialogTitle className="text-xl font-bold">Create New User</DialogTitle>
            </div>
            <DialogDescription className="text-indigo-200 mt-2 text-sm">
              Set up a new administrator, promoter, encoder, or teacher account.
            </DialogDescription>
          </div>

          <form onSubmit={handleCreateUser} className="p-8 space-y-8 bg-white">
            {/* Profile Details */}
            <div className="space-y-5">
              <SectionHeader
                icon={<UserIcon className="h-5 w-5" />}
                iconWrapperClass="bg-indigo-50 text-indigo-600"
                title="Profile Details"
                description="Basic identification for the new user."
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="dialog-name" className="text-xs font-bold text-slate-700">Full Name</Label>
                  <Input
                    id="dialog-name"
                    placeholder="e.g. John Doe"
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-[#594fb6]/20 focus-visible:border-[#594fb6]/50"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dialog-email" className="text-xs font-bold text-slate-700">Email Address</Label>
                  <Input
                    id="dialog-email"
                    type="email"
                    placeholder="john@ofijan.com"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-[#594fb6]/20 focus-visible:border-[#594fb6]/50"
                    required
                  />
                </div>
              </div>
            </div>

            {/* System Role Selection */}
            <div className="space-y-5">
              <SectionHeader
                icon={<Shield className="h-5 w-5" />}
                iconWrapperClass="bg-amber-50 text-amber-600"
                title="System Role"
                description="Select the appropriate access level."
              />
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "admin" as UserRole, label: "Administrator", desc: "Full system control", icon: Shield, borderClass: "border-indigo-500", bgClass: "bg-indigo-50/50", solidClass: "bg-indigo-500" },
                  { id: "teacher" as UserRole, label: "Teacher", desc: "Manage courses & students", icon: GraduationCap, borderClass: "border-emerald-500", bgClass: "bg-emerald-50/50", solidClass: "bg-emerald-500" },
                  { id: "encoder" as UserRole, label: "Encoder", desc: "Data entry & management", icon: FileKey, borderClass: "border-violet-500", bgClass: "bg-violet-50/50", solidClass: "bg-violet-500" },
                  { id: "promoter" as UserRole, label: "Promoter", desc: "Referral & commissions", icon: UserPlus, borderClass: "border-amber-500", bgClass: "bg-amber-50/50", solidClass: "bg-amber-500" },
                ].map((role) => (
                  <label key={role.id} className={cn(
                    "relative flex items-start gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                    newUser.role === role.id
                      ? [role.borderClass, role.bgClass, "shadow-sm"]
                      : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"
                  )}>
                    <input
                      type="radio"
                      name="dialog-role"
                      value={role.id}
                      checked={newUser.role === role.id}
                      onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                      className="sr-only"
                    />
                    <div className={cn(
                      "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-all",
                      newUser.role === role.id
                        ? [role.solidClass, "text-white shadow-sm"]
                        : "bg-slate-100 text-slate-400 group-hover:scale-110"
                    )}>
                      <role.icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-slate-900">{role.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{role.desc}</p>
                    </div>
                    {newUser.role === role.id && (
                      <div className={cn("absolute top-2 right-2 h-5 w-5 rounded-full flex items-center justify-center", role.solidClass)}>
                        <Check className="h-3 w-3 stroke-[4] text-white" />
                      </div>
                    )}
                  </label>
                ))}
              </div>

              {/* Must change password toggle */}
              <label className="flex items-center gap-3 p-4 rounded-2xl border border-slate-100 bg-slate-50/50 cursor-pointer hover:bg-slate-100/50 transition-colors">
                <input
                  type="checkbox"
                  checked={newUser.must_change_password}
                  onChange={(e) => setNewUser({ ...newUser, must_change_password: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-[#594fb6] focus:ring-[#594fb6]/20 cursor-pointer"
                />
                <div>
                  <p className="text-sm font-bold text-slate-700">Require password change on first login</p>
                  <p className="text-[11px] text-slate-500">The user will be prompted to set a new password when they sign in.</p>
                </div>
              </label>
            </div>

            {/* Teacher Configuration (only visible when teacher role is selected) */}
            {newUser.role === "teacher" && (
              <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                <SectionHeader
                  icon={<University className="h-5 w-5" />}
                  iconWrapperClass="bg-emerald-50 text-emerald-600"
                  title="Teacher Placement"
                  description="Assign the teacher to a college and department."
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* College */}
                  <div className="space-y-1.5">
                    <Label htmlFor="teacher-college" className="text-xs font-bold text-slate-700">College <span className="text-destructive">*</span></Label>
                    <Select
                      value={newUser.college_id > 0 ? String(newUser.college_id) : ""}
                      onValueChange={(val) => {
                        setNewUser({ ...newUser, college_id: parseInt(val), department_id: 0 });
                        setDepartments([]);
                      }}
                    >
                      <SelectTrigger id="teacher-college" className="h-11 rounded-xl border-emerald-200 focus-visible:ring-emerald-500/20">
                        <SelectValue placeholder={loadingCollegeData ? "Loading..." : "Select college"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-slate-200">
                        {colleges.map((college) => (
                          <SelectItem key={college.id} value={String(college.id)}>
                            <div className="flex items-center gap-2">
                              <Building2 className="h-3.5 w-3.5 text-slate-400" />
                              {college.name}
                            </div>
                          </SelectItem>
                        ))}
                        {colleges.length === 0 && !loadingCollegeData && (
                          <div className="px-2 py-4 text-center text-xs text-slate-400">No colleges available</div>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Department */}
                  <div className="space-y-1.5">
                    <Label htmlFor="teacher-dept" className="text-xs font-bold text-slate-700">Department <span className="text-destructive">*</span></Label>
                    <Select
                      value={newUser.department_id > 0 ? String(newUser.department_id) : ""}
                      onValueChange={(val) => setNewUser({ ...newUser, department_id: parseInt(val) })}
                      disabled={!newUser.college_id}
                    >
                      <SelectTrigger id="teacher-dept" className="h-11 rounded-xl border-emerald-200 focus-visible:ring-emerald-500/20">
                        <SelectValue placeholder={!newUser.college_id ? "Select college first" : "Select department"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-slate-200">
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={String(dept.id)}>
                            <div className="flex items-center gap-2">
                              <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                              {dept.name}
                            </div>
                          </SelectItem>
                        ))}
                        {departments.length === 0 && newUser.college_id > 0 && (
                          <div className="px-2 py-4 text-center text-xs text-slate-400">No departments found for this college</div>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                  <div className="flex items-center gap-2 mb-2">
                    <BookCheck className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Course Scope</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    The teacher will have access to manage courses and students within the selected department.
                    Additional course-level permissions can be configured after account creation.
                  </p>
                </div>
              </div>
            )}

            {/* Admin Permissions (only visible when admin role is selected) */}
            {newUser.role === "admin" && (
              <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                <SectionHeader
                  icon={<UserCog className="h-5 w-5" />}
                  iconWrapperClass="bg-red-50 text-red-600"
                  title="Admin Permissions"
                  description="Define the scope of administrative access."
                />

                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: "full_access", label: "Full System Access", desc: "Complete control over all admin features, settings, and user management.", icon: Shield, color: "text-red-600", bg: "bg-red-50", border: "border-red-200", checked: "bg-red-600" },
                    { id: "manage_users", label: "User Management", desc: "Create, edit, suspend, and delete user accounts across all roles.", icon: UserCog, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-200", checked: "bg-indigo-600" },
                    { id: "manage_content", label: "Content Management", desc: "Manage questions, exams, courses, and curriculum content.", icon: BookCheck, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", checked: "bg-emerald-600" },
                    { id: "manage_promoters", label: "Promoter & Referrals", desc: "Manage promoter accounts, commissions, referral rewards, and payouts.", icon: Gift, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200", checked: "bg-amber-600" },
                    { id: "view_analytics", label: "Analytics & Reports", desc: "View BI dashboards, revenue reports, user statistics, and exam analytics.", icon: Eye, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200", checked: "bg-purple-600" },
                    { id: "manage_settings", label: "System Settings", desc: "Configure system-wide settings, integrations, and platform preferences.", icon: Settings2, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200", checked: "bg-slate-600" },
                  ].map((perm) => {
                    const isChecked = newUser.permissions.includes(perm.id);
                    const isFullAccess = perm.id === "full_access";
                    return (
                      <label
                        key={perm.id}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer hover:shadow-sm group",
                          isChecked ? [perm.border, perm.bg, "shadow-sm"] : "border-slate-100 hover:border-slate-200"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (isFullAccess && e.target.checked) {
                              // Full access selects all permissions
                              setNewUser({
                                ...newUser,
                                permissions: ["full_access", "manage_users", "manage_content", "manage_promoters", "view_analytics", "manage_settings"],
                              });
                            } else if (isFullAccess && !e.target.checked) {
                              // Deselect all
                              setNewUser({ ...newUser, permissions: [] });
                            } else {
                              const updated = e.target.checked
                                ? [...newUser.permissions, perm.id]
                                : newUser.permissions.filter((p) => p !== perm.id && p !== "full_access");
                              // If all individual permissions are checked, also check full_access
                              const allIndiv = ["manage_users", "manage_content", "manage_promoters", "view_analytics", "manage_settings"];
                              const allChecked = allIndiv.every((p) => updated.includes(p));
                              setNewUser({
                                ...newUser,
                                permissions: allChecked ? ["full_access", ...allIndiv] : updated,
                              });
                            }
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-[#594fb6] focus:ring-[#594fb6]/20 cursor-pointer shrink-0"
                        />
                        <div className={cn("p-1.5 rounded-lg shrink-0 transition-all", isChecked ? perm.bg : "bg-slate-50 group-hover:bg-slate-100")}>
                          <perm.icon className={cn("h-4 w-4", isChecked ? perm.color : "text-slate-400")} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-700">{perm.label}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{perm.desc}</p>
                        </div>
                        {isChecked && (
                          <div className="h-5 w-5 rounded-full flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3 stroke-[3] text-emerald-500" />
                          </div>
                        )}
                      </label>
                    );
                  })}
                </div>

                <div className="p-3 rounded-2xl bg-gradient-to-r from-red-50 to-orange-50 border border-red-100">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-red-500" />
                    <span className="text-xs font-bold text-red-700 uppercase tracking-wider">Permission Summary</span>
                  </div>
                  <p className="text-[10px] text-slate-600 mt-1">
                    {newUser.permissions.length === 0
                      ? "No permissions selected. The admin will have limited system access."
                      : `${newUser.permissions.length} permission${newUser.permissions.length > 1 ? "s" : ""} granted: ${newUser.permissions.map((p) => p.replace(/_/g, " ")).join(", ")}.`}
                  </p>
                </div>
              </div>
            )}

            {/* Promoter Configuration (only visible when promoter role is selected) */}
            {newUser.role === "promoter" && (
              <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
                <SectionHeader
                  icon={<Gift className="h-5 w-5" />}
                  iconWrapperClass="bg-amber-50 text-amber-600"
                  title="Promoter Configuration"
                  description="Commission rate for referral earnings."
                />

                {/* Role locked badge */}
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50/50 border border-amber-100">
                  <div className="p-2 rounded-lg bg-amber-100 text-amber-600 shrink-0">
                    <BadgePercent className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-amber-700">Promoter role — locked</p>
                    <p className="text-[10px] text-amber-600">Full referral management capabilities.</p>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 rounded-full uppercase">locked</span>
                </div>

                {/* Commission Rate */}
                <div className="grid gap-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-700">Commission Rate</Label>
                    <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg">
                      {newUser.commission_rate}% rate
                    </span>
                  </div>
                  <div className="relative">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="10"
                      value={newUser.commission_rate}
                      onChange={(e) => setNewUser({ ...newUser, commission_rate: parseFloat(e.target.value) || 0 })}
                      className="h-11 rounded-xl border-amber-200 bg-amber-50/30 focus-visible:ring-amber-500/20 focus-visible:border-amber-300 text-sm font-bold text-center tracking-wider"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">%</div>
                  </div>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    Percentage of referred user payments the promoter earns.
                  </p>
                </div>

                {/* Referral Code Preview */}
                <div className="grid gap-2">
                  <Label className="text-xs font-bold text-slate-700">Promoter Code <span className="text-xs text-slate-400 font-normal">(auto-generated)</span></Label>
                  <div className="h-11 rounded-xl bg-gradient-to-r from-purple-50 to-purple-100/50 border-2 border-purple-200 border-dashed flex items-center justify-center font-mono text-sm tracking-[0.3em] font-bold text-purple-500">
                    <Lock className="h-3.5 w-3.5 text-purple-400 mr-2" />
                    ••••••••
                    <Lock className="h-3.5 w-3.5 text-purple-400 ml-2" />
                  </div>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Hash className="h-3.5 w-3.5 shrink-0" />
                    A unique 8-character code will be generated server-side upon creation.
                  </p>
                </div>

                {/* Revenue Preview */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-100">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="h-4 w-4 text-amber-600" />
                    <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Revenue Preview</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[100, 200, 500].map((amount) => (
                      <div key={amount}>
                        <p className="text-[10px] text-amber-600 font-medium">Per {amount} ETB</p>
                        <p className="text-base font-extrabold text-slate-900">
                          {((newUser.commission_rate * amount) / 100).toFixed(1)} ETB
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Security */}
            <div className="space-y-5">
              <SectionHeader
                icon={<Lock className="h-5 w-5" />}
                iconWrapperClass="bg-rose-50 text-rose-600"
                title="Security"
                description="Auto-generated access credentials."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Password */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-700">Access Password</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={generatePassword}
                      className="h-7 text-[#594fb6] hover:bg-[#594fb6]/10 text-xs font-bold px-2"
                    >
                      <RefreshCw className="h-3 w-3 mr-1" />Regenerate
                    </Button>
                  </div>
                  <div className="relative group">
                    <Input
                      type="text"
                      value={newUser.password}
                      readOnly
                      className="h-11 rounded-xl bg-slate-50 border-slate-200 font-mono text-sm text-center tracking-wider pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => { navigator.clipboard.writeText(newUser.password); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                    </Button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700">Confirm Password</Label>
                  <Input
                    type="text"
                    value={newUser.password_confirmation}
                    readOnly
                    className="h-11 rounded-xl bg-slate-50 border-slate-200 font-mono text-sm text-center tracking-wider opacity-70"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0" />
                Passwords auto-sync and are generated with maximum security (14 chars).
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
              <Button
                type="submit"
                disabled={isCreating}
                className="flex-1 h-12 rounded-xl bg-[#594fb6] hover:bg-[#4a41a0] text-white font-bold shadow-lg shadow-[#594fb6]/20 border-none"
              >
                {isCreating ? (
                  <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Creating…</>
                ) : (
                  <><UserPlus className="h-5 w-5 mr-2" /> Create Account</>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (confirm("Reset the form?")) {
                    setNewUser({ name: "", email: "", password: "", password_confirmation: "", role: "encoder", must_change_password: true, commission_rate: 10, college_id: 0, department_id: 0, permissions: [] });
                    generatePassword();
                  }
                }}
                disabled={isCreating}
                className="h-12 px-6 rounded-xl border-slate-200 text-slate-500 font-bold hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsCreateDialogOpen(false)}
                disabled={isCreating}
                className="h-12 px-6 rounded-xl text-slate-400 font-bold hover:bg-slate-50"
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
