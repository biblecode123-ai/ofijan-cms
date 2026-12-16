"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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

export function Header({ className }: HeaderProps) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();

  // Theme Management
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

  // Notifications State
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

  // Action Handlers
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

  const userRole =
    typeof user?.role === "string"
      ? user.role
      : (user?.role as any)?.name || (user?.role as any)?.slug || "User";

  return (
    <header
      className={`sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/80 backdrop-blur-xl px-6 transition-all duration-300 ${className}`}
    >
      <div className="flex-1" />

      {/* Control Actions Container */}
      <div className="flex items-center gap-3">
        {/* Dark Mode Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="text-slate-500 hover:text-slate-900 transition-colors"
        >
          {theme === "light" ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
        </Button>

        {/* Notification Hub */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative text-slate-500 hover:text-slate-900"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white animate-pulse">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-80 p-0 shadow-md border-slate-200"
            align="end"
            forceMount
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <DropdownMenuLabel className="p-0 text-sm font-bold text-slate-900">
                Notifications
              </DropdownMenuLabel>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors"
                >
                  Mark all as read
                </button>
              )}
            </div>
            <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-50">
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.is_read && markAsRead(n.id)}
                    className={`flex items-start gap-3 p-4 transition-colors hover:bg-slate-50 cursor-pointer ${!n.is_read ? "bg-indigo-50/30" : ""}`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full shrink-0 ${!n.is_read ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400"}`}
                    >
                      <Bell className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 space-y-0.5 min-w-0">
                      <p
                        className={`text-xs leading-tight truncate ${!n.is_read ? "font-semibold text-slate-900" : "text-slate-600"}`}
                      >
                        {safeRender(n.title)}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-snug">
                        {safeRender(n.message)}
                      </p>
                      <p className="text-[10px] text-slate-400 pt-0.5">
                        {safeRender(n.time_ago)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotification(n.id);
                      }}
                      className="text-slate-300 hover:text-slate-500 p-0.5 self-start transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400">
                  <Bell className="mb-2 h-6 w-6 opacity-40" />
                  <p className="text-xs font-medium">All caught up!</p>
                </div>
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Identity Avatar Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-9 w-9 rounded-full p-0 flex items-center justify-center focus-visible:ring-0"
            >
              <Avatar className="h-9 w-9 border border-slate-200">
                <AvatarFallback className="bg-indigo-600 text-white font-medium text-xs flex items-center justify-center">
                  {user ? getInitials(safeRender(user.name)) : "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-56 shadow-md border-slate-200"
            align="end"
            forceMount
          >
            <DropdownMenuLabel className="font-normal p-3">
              <div className="flex flex-col space-y-1">
                <p className="text-xs font-semibold text-slate-900 leading-none">
                  {safeRender(user?.name)}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {safeRender(user?.email)}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-slate-100" />
            <DropdownMenuItem className="text-xs py-2 text-slate-700 cursor-pointer">
              <User className="mr-2 h-3.5 w-3.5 text-slate-400" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem className="text-xs py-2 text-slate-700 cursor-pointer">
              <Settings className="mr-2 h-3.5 w-3.5 text-slate-400" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-slate-100" />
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
