"use client";

import { SidebarItem } from "./sidebar-item";
import { SidebarGroup as SidebarGroupType } from "./sidebar-types";

interface SidebarGroupProps {
  group: SidebarGroupType;
  searchQuery?: string;
}

export function SidebarGroup({ group, searchQuery }: SidebarGroupProps) {
  return (
<<<<<<< HEAD
    <div className="mb-6">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="mb-3 w-full flex items-center justify-between px-4 py-2 group/title transition-all duration-200"
      >
        <h3 className="text-xs font-semibold tracking-wide text-slate-600 group-hover/title:text-slate-900 transition-colors">
          {group.title}
        </h3>
        <ChevronRight 
          className={cn(
            "h-3.5 w-3.5 text-slate-300 transition-transform duration-300 ease-in-out",
            isOpen && "rotate-90"
          )} 
        />
      </button>
      
      <div 
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isOpen ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="flex flex-col gap-1 pb-2">
          {group.items.map((item) => (
            <SidebarItem key={item.href} title={item.title} href={item.href}
              icon={item.icon} collapsed={collapsed} badge={item.badge}
              children={item.children} />
          ))}
=======
    <div className="mb-5">
      {group.title && (
        <div className="mb-2.5 px-3 flex items-center gap-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/35">
            {group.title}
          </h3>
          <div className="flex-1 h-px bg-white/[0.04]" />
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        {group.items.map((item) => (
          <SidebarItem
            key={item.href}
            title={item.title}
            href={item.href}
            icon={item.icon}
            badge={item.badge}
            subItems={item.children}
            searchQuery={searchQuery}
          />
        ))}
      </div>
    </div>
  );
}
