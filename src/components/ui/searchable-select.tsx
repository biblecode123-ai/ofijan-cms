"use client";

import React, { useEffect, useRef, useMemo, useCallback, useState } from "react";
import { type User } from "@/lib/api";
import { Search, ChevronsUpDown, X, Clock, Users, Loader2 } from "lucide-react";

// ─── Types ──────────────────────────────────────────────

export interface UserWorkload {
  active_count: number;
  top_progress: number;
}

export interface SearchableUserSelectProps {
  /** List of encoders to show in the dropdown */
  encoders: User[];
  /** List of teachers to show in the dropdown */
  teachers: User[];
  /** Currently selected user id (as string) */
  value: string | undefined;
  /** Called when a user is selected */
  onSelect: (userId: string, userName: string, userEmail: string) => void;
  /** Optional workload map (keyed by String(userId)) */
  workload?: Map<string, UserWorkload>;
  /** Placeholder text when nothing is selected */
  placeholder?: string;
  /** Show a loading spinner instead of the dropdown */
  loading?: boolean;
  /** Disable the entire selector */
  disabled?: boolean;
}

// ─── Workload Badge ─────────────────────────────────────

function WorkloadBadge({ workload }: { workload: UserWorkload }) {
  const color =
    workload.active_count >= 5 ? "bg-red-100 text-red-700 border-red-200" :
    workload.active_count >= 3 ? "bg-amber-100 text-amber-700 border-amber-200" :
    "bg-emerald-100 text-emerald-700 border-emerald-200";

  return (
    <div className="shrink-0 flex flex-col items-end gap-0.5">
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${color}`}>
        <Clock className="h-2.5 w-2.5" />
        {workload.active_count} active
      </span>
      <div className="flex items-center gap-1.5 w-16">
        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all bg-[#594fb6]"
            style={{ width: `${workload.top_progress}%` }}
          />
        </div>
        <span className="text-[9px] font-medium text-slate-400 tabular-nums">{workload.top_progress}%</span>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────

export function SearchableUserSelect({
  encoders,
  teachers,
  value,
  onSelect,
  workload,
  placeholder = "Select a user...",
  loading = false,
  disabled = false,
}: SearchableUserSelectProps) {
  // ── State ───────────────────────────────────────────
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const resultsListRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // ── Derived ─────────────────────────────────────────

  const filteredEncoders = useMemo(() => {
    if (!searchQuery) return encoders;
    const q = searchQuery.toLowerCase();
    return encoders.filter(e =>
      e.name?.toLowerCase().includes(q) ||
      e.email?.toLowerCase().includes(q)
    );
  }, [encoders, searchQuery]);

  const filteredTeachers = useMemo(() => {
    if (!searchQuery) return teachers;
    const q = searchQuery.toLowerCase();
    return teachers.filter(t =>
      t.name?.toLowerCase().includes(q) ||
      t.email?.toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  const searchItems = useMemo(() => {
    const items: { type: "encoder" | "teacher"; data: User }[] = [];
    filteredEncoders.forEach((e) => items.push({ type: "encoder", data: e }));
    filteredTeachers.forEach((t) => items.push({ type: "teacher", data: t }));
    return items;
  }, [filteredEncoders, filteredTeachers]);

  const selectedUser = useMemo(() =>
    [...encoders, ...teachers].find(u => String(u.id) === value),
    [encoders, teachers, value]
  );

  const hasUsers = encoders.length + teachers.length > 0;

  // ── Effects ─────────────────────────────────────────

  // Reset focused index when items or dropdown changes
  useEffect(() => {
    setFocusedIndex(-1);
  }, [searchItems, searchOpen]);

  // Scroll focused item into view
  useEffect(() => {
    if (focusedIndex < 0 || !resultsListRef.current) return;
    const el = resultsListRef.current.querySelector(`[data-kb-index="${focusedIndex}"]`);
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [focusedIndex]);

  // Click-outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Handlers ────────────────────────────────────────

  const selectItem = useCallback((item: { type: "encoder" | "teacher"; data: User }) => {
    onSelect(String(item.data.id), item.data.name || "", item.data.email || "");
    setSearchOpen(false);
    setSearchQuery("");
    setFocusedIndex(-1);
  }, [onSelect]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!searchOpen || searchItems.length === 0) return;
    const last = searchItems.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setFocusedIndex((prev) => (prev >= last ? 0 : prev + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIndex((prev) => (prev <= 0 ? last : prev - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex <= last) {
          selectItem(searchItems[focusedIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        setSearchOpen(false);
        setSearchQuery("");
        break;
    }
  }, [searchOpen, searchItems, focusedIndex, selectItem]);

  // ── Render ──────────────────────────────────────────

  return (
    <div className="relative" ref={containerRef}>
      {/* Loading state */}
      {loading ? (
        <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading users...
        </div>
      ) : (
        <>
          {/* Trigger Button */}
          <button
            type="button"
            disabled={disabled || !hasUsers}
            onClick={() => setSearchOpen(!searchOpen)}
            className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#594fb6]/20 focus:border-[#594fb6] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {selectedUser ? (
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 shrink-0 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[10px] font-bold text-[#594fb6]">
                  {selectedUser.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
                <span className="truncate font-medium text-slate-900">{selectedUser.name}</span>
              </div>
            ) : (
              <span className="text-slate-400">
                {hasUsers ? placeholder : "No users available"}
              </span>
            )}
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400 ml-2" />
          </button>

          {/* Search Dropdown */}
          {searchOpen && (
            <div className="absolute z-50 w-full mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
              {/* Search Input */}
              <div className="p-2 border-b border-slate-100">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    autoFocus
                    placeholder="Search by name or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none transition-all focus:border-[#594fb6] focus:ring-1 focus:ring-[#594fb6]/20 focus:bg-white"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Results */}
              <div ref={resultsListRef} className="max-h-60 overflow-y-auto p-1.5">
                {searchItems.length > 0 ? (
                  <div>
                    {/* Encoders group */}
                    {searchItems.some(i => i.type === "encoder") && (
                      <div>
                        <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Encoders
                        </div>
                        {searchItems.map((item, idx) =>
                          item.type === "encoder" ? (
                            <button
                              key={item.data.id}
                              type="button"
                              data-kb-index={idx}
                              onClick={() => selectItem(item)}
                              onMouseEnter={() => setFocusedIndex(idx)}
                              className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-colors ${
                                idx === focusedIndex ? "bg-slate-100 ring-1 ring-slate-200" :
                                String(item.data.id) === value ? "bg-[#594fb6]/5 ring-1 ring-[#594fb6]/20" :
                                "hover:bg-slate-50"
                              }`}
                            >
                              <div className="h-7 w-7 shrink-0 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[11px] font-bold text-[#594fb6]">
                                {item.data.name?.charAt(0)?.toUpperCase() || "E"}
                              </div>
                              <div className="text-left min-w-0 flex-1">
                                <div className="font-medium text-slate-900 truncate">{item.data.name}</div>
                                <div className="text-xs text-slate-400 truncate">{item.data.email}</div>
                              </div>
                              {(() => {
                                if (!workload) return null;
                                const wl = workload.get(String(item.data.id));
                                return wl && wl.active_count > 0 ? (
                                  <WorkloadBadge workload={wl} />
                                ) : null;
                              })()}
                            </button>
                          ) : null
                        )}
                      </div>
                    )}

                    {/* Teachers group */}
                    {searchItems.some(i => i.type === "teacher") && (
                      <div>
                        <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Teachers
                        </div>
                        {searchItems.map((item, idx) =>
                          item.type === "teacher" ? (
                            <button
                              key={item.data.id}
                              type="button"
                              data-kb-index={idx}
                              onClick={() => selectItem(item)}
                              onMouseEnter={() => setFocusedIndex(idx)}
                              className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-colors ${
                                idx === focusedIndex ? "bg-slate-100 ring-1 ring-slate-200" :
                                String(item.data.id) === value ? "bg-[#594fb6]/5 ring-1 ring-[#594fb6]/20" :
                                "hover:bg-slate-50"
                              }`}
                            >
                              <div className="h-7 w-7 shrink-0 rounded-full bg-orange-500/10 flex items-center justify-center text-[11px] font-bold text-orange-600">
                                {item.data.name?.charAt(0)?.toUpperCase() || "T"}
                              </div>
                              <div className="text-left min-w-0 flex-1">
                                <div className="font-medium text-slate-900 truncate">{item.data.name}</div>
                                <div className="text-xs text-slate-400 truncate">{item.data.email}</div>
                              </div>
                              {(() => {
                                if (!workload) return null;
                                const wl = workload.get(String(item.data.id));
                                return wl && wl.active_count > 0 ? (
                                  <WorkloadBadge workload={wl} />
                                ) : null;
                              })()}
                            </button>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-6 text-center">
                    <Users className="h-8 w-8 mx-auto mb-2 text-slate-200" />
                    <p className="text-sm font-medium text-slate-500">No matching users</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {searchQuery ? `No results for "${searchQuery}"` : "No encoders or teachers found"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
