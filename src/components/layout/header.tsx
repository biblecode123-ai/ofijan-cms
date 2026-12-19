"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Bell, LogOut, User, Settings, Moon, Sun, X } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { notificationApi, getToken } from "@/lib/api";

interface Notification {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  time_ago: string;
}

interface HeaderProps {
  className?: string;
}

const SEGMENT_LABELS: Record<string, string> = {
  admin: "Admin",
  encoder: "Encoder",
  teacher: "Teacher",
  promoter: "Promoter",
  dashboard: "Dashboard",
  questions: "Questions",
  exams: "Exams",
  curriculum: "Curriculum",
  "short-notes": "Short Notes",
  quizzes: "Quiz Engine",
  topics: "Topics",
  settings: "Settings",
  users: "Users",
  departments: "Departments",
  categories: "Categories",
  create: "Create",
  import: "Import",
  edit: "Edit",
  versions: "Versions",
  review: "Review",
};

function prettySegment(segment: string) {
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function Header({ className }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();

  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof window !== "undefined"
      ? (localStorage.getItem("theme") as "light" | "dark") || "light"
      : "light",
  );

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
    localStorage.setItem("theme", newTheme);
  };

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || isLoading || !user?.id) return;
    const token = getToken();
    if (!token) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const response = await notificationApi.getAll();
      setNotifications(
        Array.isArray(response) ? response : response?.data || [],
      );

      const countRes = await notificationApi.getUnreadCount();
      if (countRes && typeof countRes.unread_count === "number") {
        setUnreadCount(countRes.unread_count);
      }
    } catch (error: any) {
      const isAuthError =
        error?.status === 401 ||
        error?.message?.toLowerCase().includes("unauthenticated") ||
        error?.message?.toLowerCase().includes("please log in") ||
        error?.message?.toLowerCase().includes("authentication required");

      if (isAuthError) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }
      console.error("Failed to sync notifications:", error);
    }
  }, [isAuthenticated, isLoading, user?.id]);

  useEffect(() => {
    if (isAuthenticated && !isLoading && user?.id) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 120000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, isLoading, user?.id, fetchNotifications]);

  useEffect(() => {
    const handleOnline = () => fetchNotifications();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [fetchNotifications]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const markAsRead = async (id: number) => {
    try {
      await notificationApi.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotification = async (id: number) => {
    try {
      await notificationApi.delete(id);
      const wasUnread = !notifications.find((n) => n.id === id)?.is_read;
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (wasUnread) setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  // Area roots have no index page (/admin, /teacher, ...). Point the first
  // breadcrumb at the area dashboard so Link prefetch does not hit a 404.
  const AREA_HOME: Record<string, string> = {
    admin: "/admin/dashboard",
    teacher: "/teacher/dashboard",
    encoder: "/encoder/dashboard",
    promoter: "/promoter/dashboard",
    student: "/student/dashboard",
  };

  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments.map((segment, index) => ({
    label: prettySegment(segment),
    href:
      index === 0
        ? AREA_HOME[segment] ?? "/" + segments.slice(0, 1).join("/")
        : "/" + segments.slice(0, index + 1).join("/"),
  }));
  const trail = crumbs.length > 2 ? [crumbs[0], crumbs[crumbs.length - 1]] : crumbs;

  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E0E1DA] bg-[#F2F3EF]/90 backdrop-blur px-4 sm:px-6 lg:px-7 ${className || ""}`}
    >
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0 pl-11 lg:pl-0">
        {trail.map((crumb, index) => (
          <span key={crumb.href} className="flex items-center gap-2 min-w-0">
            {index > 0 && <span className="text-[#C9CBC1]">/</span>}
            {index === trail.length - 1 ? (
              <span className="truncate text-[13px] font-medium text-[#1B1A22]">{crumb.label}</span>
            ) : (
              <Link href={crumb.href} className="truncate text-[13px] text-[#6E6D78] hover:text-[#1B1A22] transition-colors">
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="h-9 w-9 text-[#6E6D78] hover:text-[#1B1A22]"
          title="Toggle theme"
        >
          {theme === "light" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-9 w-9 text-[#6E6D78] hover:text-[#1B1A22]"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D99A1E] px-1 font-mono text-[9px] font-bold text-[#14122B]">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-80 p-0 rounded-xl border-[#E0E1DA] shadow-lg"
            align="end"
            forceMount
          >
            <div className="flex items-center justify-between border-b border-[#ECEDE7] p-4">
              <DropdownMenuLabel className="p-0 text-sm font-semibold text-[#1B1A22]">
                Notifications
              </DropdownMenuLabel>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs font-medium text-[#594fb6] hover:underline"
                >
                  Mark all as read
                </button>
              )}
            </div>
            <div className="max-h-[300px] overflow-y-auto divide-y divide-[#ECEDE7]">
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.is_read && markAsRead(n.id)}
                    className={`flex items-start gap-3 p-4 transition-colors hover:bg-[#F7F7F4] cursor-pointer ${!n.is_read ? "bg-[#F4F2FC]" : ""}`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-md shrink-0 ${!n.is_read ? "bg-[#594fb6]/10 text-[#594fb6]" : "bg-[#F2F3EF] text-[#6E6D78]"}`}
                    >
                      <Bell className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 space-y-0.5 min-w-0">
                      <p className={`text-xs leading-tight truncate ${!n.is_read ? "font-semibold text-[#1B1A22]" : "text-[#4B4A56]"}`}>
                        {safeRender(n.title)}
                      </p>
                      <p className="text-xs text-[#6E6D78] line-clamp-2 leading-snug">
                        {safeRender(n.message)}
                      </p>
                      <p className="font-mono text-[10px] text-[#9A99A3] pt-0.5">
                        {safeRender(n.time_ago)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotification(n.id);
                      }}
                      className="text-[#C9CBC1] hover:text-[#4B4A56] p-0.5 self-start transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center text-[#9A99A3]">
                  <Bell className="mb-2 h-5 w-5 opacity-50" />
                  <p className="text-xs">No notifications yet.</p>
                </div>
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-9 w-9 rounded-full p-0 flex items-center justify-center focus-visible:ring-0"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-[#14122B] text-white font-medium text-[11px] flex items-center justify-center">
                  {user ? getInitials(safeRender(user.name)) : "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56 rounded-xl border-[#E0E1DA] shadow-lg"
            align="end"
            forceMount
          >
            <DropdownMenuLabel className="font-normal p-3">
              <div className="flex flex-col space-y-1">
                <p className="text-xs font-semibold text-[#1B1A22] leading-none">
                  {safeRender(user?.name)}
                </p>
                <p className="text-[11px] text-[#6E6D78] truncate">
                  {safeRender(user?.email)}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-[#ECEDE7]" />
            <DropdownMenuItem className="text-xs py-2 text-[#4B4A56] cursor-pointer">
              <User className="mr-2 h-3.5 w-3.5 text-[#9A99A3]" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs py-2 text-[#4B4A56] cursor-pointer">
              <Settings className="mr-2 h-3.5 w-3.5 text-[#9A99A3]" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#ECEDE7]" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-xs py-2 text-red-600 focus:text-red-600 cursor-pointer"
            >
              <LogOut className="mr-2 h-3.5 w-3.5 opacity-80" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
