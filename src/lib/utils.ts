import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | number): string {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return num.toString();
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function getUserRoleSlug(user: any): string {
  if (!user) return "";

  // Helper to map numeric/string IDs to role slugs
  const mapId = (id: any): string => {
    if (id == null) return "";
    const num = typeof id === "string" ? parseInt(id, 10) : id;
    if (isNaN(num)) return "";
    const idMap: Record<number, string> = {
      1: "admin",
      2: "teacher",
      3: "encoder",
      4: "student",
      5: "promoter",
    };
    return idMap[num] || "";
  };

  // Check standard role fields first
  let role = user.role || user.user_type || user.type;
  if (role) {
    if (typeof role === "string") return role.toLowerCase();
    if (typeof role === "object") {
      if (role.slug) return role.slug.toLowerCase();
      if (role.name) return role.name.toLowerCase();
      if (role.id !== undefined) {
        const mapped = mapId(role.id);
        if (mapped) return mapped;
      }
    }
  }

  // Fallback: check numeric role_id directly on user
  if (user.role_id !== undefined) {
    const mapped = mapId(user.role_id);
    if (mapped) return mapped;
  }

  // Check for camelCase roleId
  if (user.roleId !== undefined) {
    const mapped = mapId(user.roleId);
    if (mapped) return mapped;
  }

  return "";
}

export function getRobustRoleSlug(user: any): string {
  if (!user) return "user";
  const slug = getUserRoleSlug(user);
  const roleMap: Record<string, string> = {
    "admin": "admin",
    "administrator": "admin",
    "superadmin": "admin",
    "super admin": "admin",
    "teacher": "teacher",
    "faculty": "teacher",
    "encoder": "encoder",
    "staff": "encoder"
  };
  return roleMap[slug] || slug || "user";
}
