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
  const role = user.role || user.user_type || user.type;
  if (!role) return "";
  if (typeof role === 'string') return role.toLowerCase();
  if (typeof role === 'object') return (role.slug || role.name || "").toLowerCase();
  return "";
}

export function getRobustRoleSlug(user: any): string {
  if (!user) return "user";
  const slug = getUserRoleSlug(user);
  const roleMap: Record<string, string> = {
    "admin": "admin",
    "administrator": "admin",
    "teacher": "teacher",
    "faculty": "teacher",
    "encoder": "encoder",
    "staff": "encoder"
  };
  return roleMap[slug] || slug || "user";
}
