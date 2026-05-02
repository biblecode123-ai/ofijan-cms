"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  Menu,
  LogOut,
  BookOpen,
} from "lucide-react";
import { topicApi } from "@/lib/api";
import { SidebarSection } from "./sidebar-section";
import {
  adminSidebarConfig,
  encoderSidebarConfig,
  teacherSidebarConfig,
} from "./sidebar-config";

interface SidebarProps {
  className?: string;
}

export const Sidebar = memo(function Sidebar({ className }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);

  const [topics, setTopics] = useState<any[]>([]);

  const userRole = typeof user?.role === 'string' 
    ? user.role 
    : (user?.role as any)?.slug || (user?.role as any)?.name?.toLowerCase();

  const menuConfig = userRole === "admin"
    ? adminSidebarConfig
    : userRole === "teacher"
      ? teacherSidebarConfig
      : encoderSidebarConfig;

  // Fetch topics for the sidebar
  useState(() => {
    const fetchTopics = async () => {
      try {
        const data = await topicApi.getWithCount();
        if (data && Array.isArray(data)) {
          setTopics(data);
        }
      } catch (error) {
        console.error("Failed to fetch sidebar topics:", error);
      }
    };
    fetchTopics();
  });

  // Inject dynamic topics into the menu config
  const enhancedMenuConfig = menuConfig.map(section => {
    return {
      ...section,
      groups: section.groups.map(group => {
        if (group.title === "Questions by Topic") {
          return {
            ...group,
            items: group.items.map(item => {
              if (item.title === "Topics") {
                return {
                  ...item,
                  children: topics.map(topic => ({
                    title: `${topic.name} (${topic.questions_count})`,
                    href: `/${userRole}/topics/${topic.id}`,
                    icon: BookOpen,
                  }))
                };
              }
              return item;
            })
          };
        }
        return group;
      })
    };
  });

  return (
    <>
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden"
        onClick={() => setCollapsed(!collapsed)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen transition-all duration-300 ease-in-out flex flex-col bg-[#4F46E5] text-white shadow-2xl",
          collapsed ? "-translate-x-full lg:translate-x-0 lg:w-20" : "translate-x-0 w-64",
          className
        )}
      >
        {/* Logo */}
        <div className="flex h-20 items-center justify-between border-b border-white/5 px-6 shrink-0 bg-white/[0.02]">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-primary font-bold">
                O
              </div>
              <span className="text-lg font-semibold">Ofijan CMS</span>
            </Link>
          )}
          {collapsed && (
            <Link href="/" className="flex items-center justify-center flex-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-primary font-bold">
                O
              </div>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-white/50 hover:text-white hover:bg-white/10 rounded-full h-8 w-8"
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronLeft
              className={cn(
                "h-4 w-4 transition-transform duration-300",
                collapsed && "rotate-180"
              )}
            />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-2">
          {enhancedMenuConfig.map((section, index) => (
            <SidebarSection
              key={index}
              section={section}
              collapsed={collapsed}
            />
          ))}
        </nav>

        {/* User Info */}
        <div className="shrink-0 border-t border-white/5 bg-white/[0.02]">
          {!collapsed && user && (
            <div className="p-4">
              <div className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-indigo-400 text-white text-sm font-bold shadow-lg">
                  {safeRender(user.name).charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="truncate text-sm font-semibold">{safeRender(user.name)}</p>
                  <p className="truncate text-[10px] text-white/40 uppercase tracking-widest font-bold font-mono">
                    {typeof user.role === "string" 
                      ? user.role 
                      : (user.role as any)?.name || (user.role as any)?.slug || "User"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={logout}
                  className="text-white/40 hover:text-red-400 hover:bg-red-400/10 h-8 w-8"
                  title="Logout"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          {collapsed && user && (
            <div className="flex flex-col items-center gap-4 py-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-indigo-400 text-white text-sm font-bold shadow-lg" title={safeRender(user.name)}>
                {safeRender(user.name).charAt(0).toUpperCase()}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                className="text-white/40 hover:text-red-400 hover:bg-red-400/10 h-8 w-8"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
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
