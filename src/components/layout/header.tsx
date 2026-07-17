"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Bell,
  LogOut,
  User,
  Settings,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { getInitials } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useState, useEffect, useCallback } from "react";
import { notificationApi } from "@/lib/api";

interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  is_read: boolean;
  time_ago: string;
  data?: any;
}

interface HeaderProps {
  className?: string;
}

export function Header({ className }: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("theme") as "light" | "dark") || "light";
    }
    return "light";
  });

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
    localStorage.setItem("theme", newTheme);
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const response = await notificationApi.getAll();
      if (response && Array.isArray(response)) {
        setNotifications(response);
      } else if (response && response.data) {
        setNotifications(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
    try {
      const countRes = await notificationApi.getUnreadCount();
      if (countRes && typeof countRes.unread_count === 'number') {
        setUnreadCount(countRes.unread_count);
      }
    } catch (error) {
      console.error("Failed to fetch unread count:", error);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      fetchNotifications();

      const interval = setInterval(fetchNotifications, 120000);
      return () => clearInterval(interval);
    }
  }, [user, fetchNotifications]);

  useEffect(() => {
    const handleOnline = () => fetchNotifications();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [fetchNotifications]);

  const markAllRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const markAsRead = async (id: number) => {
    try {
      await notificationApi.markAsRead(id);
      setNotifications(notifications.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const deleteNotification = async (id: number) => {
    try {
      await notificationApi.delete(id);
      const wasUnread = notifications.find(n => n.id === id)?.is_read === false;
      setNotifications(notifications.filter(n => n.id !== id));
      if (wasUnread) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 flex h-16 sm:h-20 items-center justify-between border-b border-slate-200/60 bg-white/80 backdrop-blur-xl px-4 sm:px-6 lg:px-8 ${className}`}
    >
      <div className="flex-1" />

      {/* Right Section */}
      <div className="flex items-center gap-3 2xl:gap-4">
        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="text-slate-500 hover:text-slate-900 2xl:h-11 2xl:w-11"
        >
          {theme === "light" ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
        </Button>

        {/* Notifications */}
        <DropdownMenu open={notificationOpen} onOpenChange={setNotificationOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative text-slate-500 hover:text-slate-900 2xl:h-11 2xl:w-11"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] text-white animate-pulse">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80 p-0" align="end" forceMount>
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <DropdownMenuLabel className="p-0 font-bold">Notifications</DropdownMenuLabel>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto p-0 text-xs font-semibold text-primary hover:bg-transparent"
                  onClick={markAllRead}
                >
                  Mark all as read
                </Button>
              )}
            </div>
            <div className="max-h-[300px] overflow-y-auto">
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.is_read && markAsRead(n.id)}
                    className={`flex items-start gap-3 p-4 transition-colors hover:bg-slate-50 cursor-pointer ${!n.is_read ? 'bg-blue-50/30' : ''}`}
                  >
                    <div className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full ${!n.is_read ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                      <Bell className="h-4 w-4" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className={`text-sm leading-tight ${!n.is_read ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
                        {safeRender(n.title)}
                      </p>
                      <p className="text-xs text-slate-500 leading-snug">{safeRender(n.message)}</p>
                      <p className="text-[10px] text-slate-400">{safeRender(n.time_ago)}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotification(n.id);
                      }}
                      className="text-slate-300 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                  <Bell className="mb-2 h-8 w-8 text-slate-200" />
                  <p className="text-sm text-slate-500">All caught up!</p>
                </div>
              )}
            </div>
            {notifications.length > 0 && (
              <div className="border-t border-slate-100 p-2 text-center">
                <Button variant="ghost" size="sm" className="w-full text-xs font-semibold text-slate-500">
                  View all activity
                </Button>
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Role Badge Display */}
        <Badge className="2xl:text-sm 2xl:px-3 2xl:py-1" variant={
          (user?.role === "admin" || (user?.role as any)?.slug === "admin") 
            ? "default" 
            : "secondary"
        }>
          {typeof user?.role === "string" 
            ? user.role.charAt(0).toUpperCase() + user.role.slice(1) 
            : safeRender((user?.role as any)?.name || (user?.role as any)?.slug || "User")}
        </Badge>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-10 w-10 2xl:h-12 2xl:w-12 rounded-full"
            >
              <Avatar className="h-10 w-10 2xl:h-12 2xl:w-12">
                <AvatarFallback className="bg-primary text-white">
                  {user ? getInitials(safeRender(user.name)) : "U"}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{safeRender(user?.name)}</p>
                <p className="text-xs leading-none text-slate-500">
                  {safeRender(user?.email)}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
