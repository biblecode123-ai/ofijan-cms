"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef, memo } from "react";
import { userApi, planApi, type User, type Plan } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent } from "@/components/ui/card";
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
  BadgeCheck,
  BadgeX,
  Send,
  Calendar,
  Activity,
  Eye,
  EyeOff
} from "lucide-react";
import { getRobustRoleSlug } from "@/lib/utils";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";

type UserRole = "admin" | "encoder" | "teacher" | "promoter";

interface UserStats {
  total: number;
  byRole: Record<string, number>;
  premium: number;
  growth?: { month: string; users: number }[];
}

// Memoized user row component
const UserRow = memo(({ 
  user, 
  onToggleStatus,
  onDelete,
  onResetPassword
}: { 
  user: User; 
  onToggleStatus: (id: string | number, active: boolean) => void;
  onDelete: (user: User) => void;
  onResetPassword: (user: User) => void;
}) => {
  const role = getRobustRoleSlug(user);
  const isActive = user.is_active !== false;
  // Status fields are absent on older backend payloads — undefined falls back to "—".
  const emailVerified = user.email_verified;
  const telegramLinked = user.telegram_linked;
  
  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-red-50 text-red-700 border-red-100";
      case "teacher": return "bg-purple-50 text-purple-700 border-purple-100";
      case "encoder": return "bg-blue-50 text-blue-700 border-blue-100";
      case "promoter": return "bg-amber-50 text-amber-700 border-amber-100";
      default: return "bg-green-50 text-green-700 border-green-100";
    }
  };

  return (
    <TableRow className="group hover:bg-stone-100/60 transition-colors">
      <TableCell className="py-3 px-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="h-9 w-9 border border-stone-200/70 shrink-0">
            <AvatarFallback className="bg-stone-200/60 text-[#594fb6] font-semibold text-xs">
              {user.name?.charAt(0).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-census-ink leading-none mb-1 truncate">{safeRender(user.name)}</span>
            <span className="text-xs text-[#78716C] leading-none truncate">{safeRender(user.email)}</span>
          </div>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        <Badge variant="outline" className={cn("font-medium capitalize px-2 py-0", getRoleColor(role))}>
          {role}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        {(user as any)?.plan === 'tutorial' || (user as any)?.is_tutorial ? (
          <Badge className="bg-purple-50 text-purple-700 border-purple-100 hover:bg-purple-50 font-medium px-2 py-0">
            <GraduationCap className="w-3 h-3 mr-1" />
            Tutorial Student
          </Badge>
        ) : user.is_premium || (user as any)?.plan === 'premium' ? (
          <Badge className="bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-50 font-medium px-2 py-0">
            <Crown className="w-3 h-3 mr-1" />
            Premium
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[#78716C] font-normal px-2 py-0 border-stone-200">
            Free
          </Badge>
        )}
      </TableCell>
      <TableCell className="py-3 px-4 hidden md:table-cell">
        <div className="flex items-center gap-2">
          <div className={cn("h-1.5 w-1.5 rounded-full", isActive ? "bg-emerald-500" : "bg-stone-300")} />
          <span className={cn("text-xs font-medium", isActive ? "text-emerald-700" : "text-[#78716C]")}>
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 hidden lg:table-cell">
        {emailVerified === undefined ? (
          <span className="text-xs text-[#A8A29E]">—</span>
        ) : emailVerified ? (
          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-50 font-medium px-2 py-0 gap-1">
            <BadgeCheck className="w-3 h-3" />
            Verified
          </Badge>
        ) : (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-50 font-medium px-2 py-0 gap-1">
            <BadgeX className="w-3 h-3" />
            Unverified
          </Badge>
        )}
      </TableCell>
      <TableCell className="py-3 px-4 hidden lg:table-cell">
        {telegramLinked === undefined ? (
          <span className="text-xs text-[#A8A29E]">—</span>
        ) : telegramLinked ? (
          <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-100 hover:bg-sky-50 font-medium px-2 py-0 gap-1">
            <Send className="w-3 h-3" />
            Telegram
          </Badge>
        ) : (
          <span className="text-xs text-[#A8A29E]">Not linked</span>
        )}
      </TableCell>
      <TableCell className="py-3 px-4 text-right sticky right-0 bg-white z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl shadow-lg border-stone-200">
            <DropdownMenuLabel className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest px-3 py-2">Actions</DropdownMenuLabel>
            <DropdownMenuItem className="cursor-pointer focus:bg-stone-100/60" onClick={() => onResetPassword(user)}>
              <Lock className="mr-2 h-4 w-4 text-[#A8A29E]" /> Reset Password
            </DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer focus:bg-stone-100/60">
              <Edit3 className="mr-2 h-4 w-4 text-[#A8A29E]" /> Edit Profile
            </DropdownMenuItem>
            <DropdownMenuItem 
              className={cn("cursor-pointer focus:bg-stone-100/60", isActive ? "text-red-600 focus:text-red-600" : "text-emerald-600 focus:text-emerald-600")}
              onClick={() => onToggleStatus(user.id, !isActive)}
            >
              {isActive ? (
                <><PowerOff className="mr-2 h-4 w-4" /> Suspend User</>
              ) : (
                <><Power className="mr-2 h-4 w-4" /> Activate User</>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-stone-200/60" />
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
        <TableCell className="py-3 px-4 hidden lg:table-cell"><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
        <TableCell className="py-3 px-4 hidden lg:table-cell"><Skeleton className="h-3 w-14" /></TableCell>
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
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  // These range values come directly from Laravel's paginator metadata.
  const [serverFrom, setServerFrom] = useState<number | null>(null);
  const [serverTo, setServerTo] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    role: "all",
    plan: "all"
  });
  const [registeredPeriod, setRegisteredPeriod] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  // Ignore responses from older filter/page requests that finish out of order.
  const usersRequestId = useRef(0);

  // Create user dialog
  const [isResetPasswordDialogOpen, setIsResetPasswordDialogOpen] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "", email: "", password: "", password_confirmation: "",
    role: "encoder" as UserRole, user_type: "encoder", must_change_password: true,
  });
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const handleResetPasswordClick = (user: User) => {
    setSelectedUser(user);
    setResetPassword("");
    setResetPasswordConfirm("");
    setIsResetPasswordDialogOpen(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (resetPassword !== resetPasswordConfirm) {
      toast.error("Passwords do not match");
      return;
    }
    try {
      setIsResetting(true);
      await userApi.resetUserPassword(selectedUser.id, {
        password: resetPassword,
        password_confirmation: resetPasswordConfirm,
      });
      toast.success("Password reset successfully");
      setIsResetPasswordDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to reset password");
    } finally {
      setIsResetting(false);
    }
  };
  
  const generatePassword = (): string => {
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
      return password;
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
    const requestId = ++usersRequestId.current;
    setIsFetching(true);
    if (users.length === 0) setIsLoading(true);

    try {
      const response = await userApi.getAll({
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
        role: filters.role !== "all" ? filters.role : undefined,
        plan: filters.plan as "all" | "free" | "premium" | "tutorial",
        registered_period: registeredPeriod !== "all" && !dateFrom && !dateTo ? registeredPeriod : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      if (requestId !== usersRequestId.current) return;

      // Laravel paginated ResourceCollections return { data: [], meta: { ... } }.
      // Keep the paginator metadata intact and use it as the sole source of truth
      // for page number, page size, range, total and last page.
      const meta =
        response?.meta?.pagination ??
        response?.meta ??
        response?.pagination ??
        response?.data?.meta?.pagination ??
        response?.data?.meta ??
        response?.data?.pagination ??
        {};

      const userList: User[] = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.data)
        ? response.data.data
        : Array.isArray(response?.users)
        ? response.users
        : Array.isArray(response)
        ? response
        : [];

      const toPositiveInteger = (value: unknown, fallback: number) => {
        const parsed = Number(value);
        return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
      };
      const totalValue = meta.total ?? response?.total ?? response?.data?.total;
      const total = totalValue != null && Number.isFinite(Number(totalValue))
        ? Math.max(0, Number(totalValue))
        : userList.length;
      const serverPageSize = toPositiveInteger(meta.per_page ?? response?.per_page, pageSize);
      const lastPage = toPositiveInteger(
        meta.last_page ?? response?.last_page ?? meta.total_pages,
        Math.max(1, Math.ceil(total / serverPageSize))
      );
      const serverPage = Math.min(
        toPositiveInteger(meta.current_page ?? response?.current_page, currentPage),
        lastPage
      );
      const fromValue = meta.from ?? response?.from;
      const toValue = meta.to ?? response?.to;

      setUsers(userList);
      setCurrentPage(serverPage);
      setPageSize(serverPageSize);
      setTotalItems(total);
      setTotalPages(lastPage);
      setServerFrom(fromValue == null ? null : Number(fromValue));
      setServerTo(toValue == null ? null : Number(toValue));
    } catch (err: any) {
      if (requestId !== usersRequestId.current) return;
      console.error("[Users] Fetch error:", err);
      // Enhanced error handling with specific messages
      if (err.status === 401) {
        toast.error("Authentication required. Please log in again.");
      } else if (err.status === 403) {
        toast.error("Permission denied. You don't have access to user management.");
      } else if (err.status === 500) {
        toast.error("Server error: Users endpoint is not available. Using empty data.");
        // Set empty state to prevent page crash
        setUsers([]);
        setTotalItems(0);
        setTotalPages(1);
      } else if (err.status === 502) {
        toast.error("Backend server temporarily unavailable. Please try again later.");
      } else {
        toast.error(err?.message || "Failed to load users. Please try again.");
      }
    } finally {
      if (requestId === usersRequestId.current) {
        setIsLoading(false);
        setIsFetching(false);
      }
    }
  }, [currentPage, pageSize, debouncedSearch, filters, registeredPeriod, dateFrom, dateTo]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await userApi.getStats();
      const statsData = response?.data || response;
      if (statsData) {
        setStats({
          total: statsData.total || 0,
          byRole: statsData.byRole || {},
          premium: statsData.premium || 0,
          growth: statsData.growth || [],
        });
      }
    } catch (err: any) {
      console.error("[Users] Stats error:", err);
      // Enhanced error handling for stats endpoint
      if (err.status === 500 || err.status === 502) {
        // Use fallback empty stats to prevent page crash
        setStats({ total: 0, byRole: {}, premium: 0, growth: [] });
      }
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
  };    const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.email) {
      toast.error("Please fill in all required fields");
      return;
    }
    
    // Build payload — generate password synchronously if empty to avoid the
    // stale-closure bug where setNewUser hasn't propagated by the API call.
    let payload = { ...newUser };
    if (!payload.password) {
      const generated = generatePassword();
      payload = { ...payload, password: generated, password_confirmation: generated };
    }
    
    try {
      setIsCreating(true);
      await userApi.create(payload);
      toast.success("User created successfully");
      setIsCreateDialogOpen(false);
      setNewUser({
        name: "", email: "", password: "", password_confirmation: "",
        role: "encoder", user_type: "encoder", must_change_password: true,
      });
      fetchUsers();
      fetchStats();
    } catch (err: any) {
      console.error("[CreateUser] Failed:", err);
      toast.error(err.message || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  useEffect(() => {
    if (isCreateDialogOpen && !newUser.password) generatePassword();
  }, [isCreateDialogOpen]);

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-census-ink">Users</h1>
          <p className="text-[#78716C] font-medium text-sm mt-0.5">Manage users, roles, and permissions</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh} 
            disabled={isFetching}
            className="border-stone-200 text-[#57534E] bg-white h-9 px-4 rounded-lg font-semibold hover:bg-stone-100/60"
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
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 sm:gap-4">
        {[
          { label: "Total Users", value: stats.total, icon: Users, color: "text-[#57534E]", bg: "bg-stone-100/60" },
          { label: "Students", value: stats.byRole?.student || 0, icon: GraduationCap, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Teachers", value: stats.byRole?.teacher || 0, icon: Shield, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Premium", value: stats.premium, icon: Crown, color: "text-amber-600", bg: "bg-amber-50" },
          { 
            label: "This Month", 
            value: stats.growth?.slice(-1)[0]?.users || 0, 
            icon: Calendar, 
            color: "text-emerald-600", 
            bg: "bg-emerald-50" 
          },
          { 
            label: "Last 3 Months", 
            value: stats.growth?.slice(-3).reduce((acc, curr) => acc + curr.users, 0) || 0, 
            icon: Activity, 
            color: "text-indigo-600", 
            bg: "bg-indigo-50" 
          },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-stone-200/70 rounded-xl p-4 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest truncate">{stat.label}</p>
              <p className="font-mono text-xl font-semibold text-census-ink leading-tight truncate tabular-nums">
                {stat.value.toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Unified Filter Bar (Sticky) */}
      <div className="sticky top-0 z-20 bg-[#f9fafb]/90 backdrop-blur-md pt-2 pb-4 -mx-1 px-1">
        <div className="bg-white border border-stone-200 rounded-xl shadow-sm p-2 flex flex-col md:flex-row items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
            <Input
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                debouncedSetSearch(e.target.value);
              }}
              className="pl-9 h-10 border-transparent bg-stone-100/60 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 focus-visible:border-[#594fb6]/50 rounded-lg text-sm"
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
              <SelectTrigger className="h-10 w-[140px] border-stone-200/70 bg-stone-100/60 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-[#A8A29E]" />
                  <SelectValue placeholder="Role" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-stone-200">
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
              <SelectTrigger className="h-10 w-[140px] border-stone-200/70 bg-stone-100/60 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <SelectValue placeholder="Plan" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-stone-200">
                <SelectItem value="all">All Plans</SelectItem>
                <SelectItem value="free">Free Plan</SelectItem>
                <SelectItem value="premium">Premium Plan</SelectItem>
                <SelectItem value="tutorial">Tutorial Plan</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={registeredPeriod}
              onValueChange={(value) => {
                setRegisteredPeriod(value);
                setDateFrom("");
                setDateTo("");
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[160px] border-stone-200/70 bg-stone-100/60 rounded-lg text-xs font-medium">
                <Calendar className="mr-2 h-3.5 w-3.5 text-[#A8A29E]" />
                <SelectValue placeholder="Registration date" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-stone-200">
                <SelectItem value="all">Any registration date</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="yesterday">Yesterday</SelectItem>
                <SelectItem value="this_week">This week</SelectItem>
                <SelectItem value="last_7_days">Last 7 days</SelectItem>
                <SelectItem value="this_month">This month</SelectItem>
                <SelectItem value="last_month">Last month</SelectItem>
                <SelectItem value="this_year">This year</SelectItem>
                <SelectItem value="last_year">Last year</SelectItem>
              </SelectContent>
            </Select>

            <div className="h-6 w-px bg-stone-200/60 mx-1 hidden md:block" />

            <PageSizeSelector 
              value={pageSize} 
              onChange={(val) => {
                setPageSize(val);
                setCurrentPage(1);
              }} 
            />
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-end gap-2 rounded-lg border border-stone-200/70 bg-white p-3">
          <div className="text-xs font-semibold text-[#57534E] self-center mr-1">Custom registration range</div>
          <div className="space-y-1">
            <Label htmlFor="users-date-from" className="text-[11px] text-[#78716C]">From</Label>
            <Input id="users-date-from" type="date" value={dateFrom} onChange={(e) => {
              setDateFrom(e.target.value); setRegisteredPeriod("all"); setCurrentPage(1);
            }} className="h-9 w-[155px]" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="users-date-to" className="text-[11px] text-[#78716C]">To</Label>
            <Input id="users-date-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => {
              setDateTo(e.target.value); setRegisteredPeriod("all"); setCurrentPage(1);
            }} className="h-9 w-[155px]" />
          </div>
          {(dateFrom || dateTo || registeredPeriod !== "all") && <Button variant="ghost" size="sm" onClick={() => {
            setDateFrom(""); setDateTo(""); setRegisteredPeriod("all"); setCurrentPage(1);
          }}>Clear date filter</Button>}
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
                    : "bg-white text-[#57534E] border-stone-200 hover:border-stone-300 hover:bg-stone-100/60"
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto relative">
          {/* Fade indicator for horizontal scroll */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white/80 to-transparent z-10" />
          <Table className="min-w-[500px] md:min-w-[760px]">
            <TableHeader className="bg-stone-100/60">
              <TableRow className="hover:bg-transparent border-b-stone-200/70">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">User</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 hidden md:table-cell">Role</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 hidden md:table-cell">Plan</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 hidden md:table-cell">Status</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 hidden lg:table-cell">Email</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 hidden lg:table-cell">Telegram</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4 sticky right-0 bg-stone-100/60 z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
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
                      <div className="p-4 bg-stone-100/60 rounded-full">
                        <UserIcon className="h-8 w-8 text-[#D6D3D1]" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-census-ink font-bold">No users found</p>
                        <p className="text-[#78716C] text-xs">Try adjusting your filters or search query.</p>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-8 rounded-lg text-xs"
                        onClick={() => {
                          setFilters({ role: "all", plan: "all" });
                          setRegisteredPeriod("all");
                          setDateFrom("");
                          setDateTo("");
                          setSearchQuery("");
                          setDebouncedSearch("");
                          setCurrentPage(1);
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
                    onResetPassword={handleResetPasswordClick}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination */}
        {(totalPages >= 1 && totalItems > 0) && (
          <div className="p-4 border-t border-stone-200/70">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              startItem={serverFrom}
              endItem={serverTo}
              onPageChange={setCurrentPage}
              className="justify-center sm:justify-between"
            />
          </div>
        )}
      </div>

      {/* Reset Password Dialog */}
      <Dialog open={isResetPasswordDialogOpen} onOpenChange={setIsResetPasswordDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>Reset password for {selectedUser?.name}</DialogDescription>
          </DialogHeader>
           <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
             <div className="relative">
               <Input 
                  type={showResetPassword ? "text" : "password"}
                  placeholder="New Password"
                  value={resetPassword}
                  onChange={e => setResetPassword(e.target.value)}
                  required
                  className="pr-10"
               />
               <button
                 type="button"
                 onClick={() => setShowResetPassword(!showResetPassword)}
                 className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
               >
                 {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
               </button>
             </div>
             <div className="relative">
               <Input 
                  type={showResetConfirmPassword ? "text" : "password"}
                  placeholder="Confirm New Password"
                  value={resetPasswordConfirm}
                  onChange={e => setResetPasswordConfirm(e.target.value)}
                  required
                  className="pr-10"
               />
               <button
                 type="button"
                 onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                 className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
               >
                 {showResetConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
               </button>
             </div>
             <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setIsResetPasswordDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isResetting}>
                   {isResetting ? "Resetting..." : "Reset Password"}
                </Button>
             </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 rounded-2xl overflow-hidden border-none shadow-2xl">
          <div className="bg-[#594fb6] p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Add New User</DialogTitle>
              <DialogDescription className="text-[#594fb6]/20 text-blue-50 font-medium">
                Create a new administrator or team member.
              </DialogDescription>
            </DialogHeader>
          </div>
          
          <form onSubmit={handleCreateUser} className="p-6 space-y-5 bg-white">
            <div className="grid gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-bold text-[#44403C] ml-0.5">Full Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. John Doe"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="h-10 rounded-lg border-stone-200 focus-visible:ring-[#594fb6]/20 focus-visible:border-[#594fb6]/50"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-bold text-[#44403C] ml-0.5">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@example.com"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="h-10 rounded-lg border-stone-200 focus-visible:ring-[#594fb6]/20 focus-visible:border-[#594fb6]/50"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="role" className="text-xs font-bold text-[#44403C] ml-0.5">Role</Label>
                  <Select 
                    value={newUser.role} 
                    onValueChange={(val) => setNewUser({ ...newUser, role: val as UserRole })}
                  >
                    <SelectTrigger className="h-10 rounded-lg border-stone-200 focus:ring-[#594fb6]/20 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-stone-200">
                      <SelectItem value="encoder">Encoder</SelectItem>
                      <SelectItem value="teacher">Teacher</SelectItem>
                      <SelectItem value="promoter">Promoter</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center space-x-2 pt-6">
                  <input
                    type="checkbox"
                    id="must_change"
                    checked={newUser.must_change_password}
                    onChange={(e) => setNewUser({ ...newUser, must_change_password: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-[#594fb6] focus:ring-[#594fb6]/20 cursor-pointer"
                  />
                  <Label htmlFor="must_change" className="text-[10px] text-[#78716C] font-bold cursor-pointer leading-none">
                    Require password reset
                  </Label>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-[#44403C] ml-0.5">Auto-generated Password</Label>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="sm" onClick={generatePassword} className="h-7 text-[#594fb6] hover:bg-[#594fb6]/10 text-xs font-bold px-2">
                      <RefreshCw className="h-3 w-3 mr-1" />Regenerate
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(newUser.password); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="h-7 text-[#78716C] hover:bg-stone-200/60 text-xs font-bold px-2">
                      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    </Button>
                  </div>
                </div>
                <div className="relative">
                  <Input
                    type="text"
                    value={newUser.password}
                    readOnly
                    className="h-10 rounded-lg bg-stone-100/60 border-stone-200 font-mono text-sm text-center tracking-wider"
                  />
                </div>
              </div>
            </div>
            
            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => setIsCreateDialogOpen(false)}
                className="rounded-lg h-10 px-6 font-bold text-[#A8A29E] hover:bg-stone-100/60"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={isCreating}
                className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-lg h-10 px-8 font-bold border-none"
              >
                {isCreating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Create User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
