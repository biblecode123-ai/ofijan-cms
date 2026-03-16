"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo } from "react";
import { cn } from "@/lib/utils";
import { useAuthStore, UserRole } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Users,
  FileQuestion,
  FileText,
  ClipboardCheck,
  GraduationCap,
  BookOpen,
  Send,
  Trophy,
  Zap,
  Megaphone,
  Settings,
  CreditCard,
  BarChart,
  Bookmark,
  ChevronLeft,
  Menu,
} from "lucide-react";
import { useState } from "react";

interface SidebarItem {
  title: string;
  href: string;
  icon: React.ElementType;
  roles?: UserRole[];
}

const adminMenuItems: SidebarItem[] = [
  { title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { title: "Users", href: "/admin/users", icon: Users },
  { title: "Questions", href: "/admin/questions", icon: FileQuestion },
  { title: "Exams", href: "/admin/exams", icon: FileText },
  { title: "Quizzes", href: "/admin/quizzes", icon: ClipboardCheck },
  { title: "Scholarships", href: "/admin/scholarships", icon: GraduationCap },
  { title: "Blog", href: "/admin/blog", icon: BookOpen },
  { title: "Telegram Campaigns", href: "/admin/telegram", icon: Send },
  { title: "Leaderboard", href: "/admin/leaderboard", icon: Trophy },
  { title: "Student Activity", href: "/admin/activities", icon: Zap },
  { title: "Ads", href: "/admin/ads", icon: Megaphone },
  { title: "Feature Settings", href: "/admin/settings/features", icon: Settings },
  { title: "Payment Settings", href: "/admin/settings/payments", icon: CreditCard },
  { title: "Analytics", href: "/admin/analytics", icon: BarChart },
];

const encoderMenuItems: SidebarItem[] = [
  { title: "Dashboard", href: "/encoder/dashboard", icon: LayoutDashboard },
  { title: "Questions", href: "/encoder/questions", icon: FileQuestion },
  { title: "Exams", href: "/encoder/exams", icon: FileText },
  { title: "Quizzes", href: "/encoder/quizzes", icon: ClipboardCheck },
  { title: "Blog", href: "/encoder/blog", icon: BookOpen },
  { title: "Content Library", href: "/encoder/library", icon: Bookmark },
];

interface SidebarProps {
  className?: string;
}

export const Sidebar = memo(function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);

  const menuItems = user?.role === "admin" ? adminMenuItems : encoderMenuItems;

  return (
    <>
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 md:hidden"
        onClick={() => setCollapsed(!collapsed)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen bg-primary text-white transition-all duration-300",
          collapsed ? "w-16" : "w-60",
          className
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-primary/20 px-4">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-primary font-bold">
                O
              </div>
              <span className="text-lg font-semibold">Ofijan CMS</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronLeft
              className={cn(
                "h-5 w-5 transition-transform",
                collapsed && "rotate-180"
              )}
            />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-1 p-2">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-white/20 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white",
                  collapsed && "justify-center px-2"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.title}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Info */}
        {!collapsed && user && (
          <div className="absolute bottom-0 left-0 right-0 border-t border-primary/20 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-sm font-medium">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-white/60">{user.role}</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Overlay */}
      {collapsed && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setCollapsed(false)}
        />
      )}
    </>
  );
});
