"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, Search, ShieldCheck, ShieldX } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getToken } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type AuditUser = {
  id: number; name: string | null; email: string | null; phone_number: string | null;
  registered_at: string; premium_expires_at: string | null; approved_payments_count: number;
  pending_payments_count: number; active_subscriptions_count: number;
  classification: "verified_paid" | "authorized_manual" | "needs_review" | "suspected_unpaid";
  can_revoke: boolean;
};

const label: Record<AuditUser["classification"], string> = {
  verified_paid: "Verified paid", authorized_manual: "Authorized manual",
  needs_review: "Needs review", suspected_unpaid: "Potentially bug-affected",
};

export default function PremiumAuditPage() {
  const [users, setUsers] = useState<AuditUser[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ page: String(page), per_page: "50" });
      if (search.trim()) params.set("search", search.trim());
      if (from) params.set("registered_from", from);
      if (to) params.set("registered_to", to);
      const [listRes, summaryRes] = await Promise.all([
        fetch(`/api/admin/premium-audit?${params}`, { cache: "no-store", headers: { Authorization: `Bearer ${getToken() || ""}` } }),
        fetch(`/api/admin/premium-audit?action=summary&registered_from=${from}&registered_to=${to}`, { cache: "no-store", headers: { Authorization: `Bearer ${getToken() || ""}` } }),
      ]);
      const [list, stats] = await Promise.all([listRes.json(), summaryRes.json()]);
      if (!listRes.ok || !list.success) throw new Error(list.message || "Could not load audit records");
      setUsers(list.data || []);
      setTotal(list.meta?.pagination?.total || 0);
      setSummary(stats.data || {});
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load audit"); }
    finally { setLoading(false); }
  }, [page, search, from, to]);

  useEffect(() => { void load(); }, [load]);

  async function revoke(user: AuditUser) {
    const reason = window.prompt(`Confirm review of ${user.name || user.email}. Enter the reason for revoking this unverified Premium access:`);
    if (!reason || reason.trim().length < 10) return;
    if (!window.confirm("This will cancel active subscriptions and remove Premium access. Payment records will not be deleted. Continue?")) return;
    setBusyId(user.id);
    try {
      const response = await fetch(`/api/admin/premium-audit/${user.id}`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken() || ""}` },
        body: JSON.stringify({ reason: reason.trim(), confirmation: "REVOKE_PREMIUM" }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || result.errors?.user?.[0] || "Revocation failed");
      await load();
      window.alert("Premium access revoked. Audit record saved.");
    } catch (e) { window.alert(e instanceof Error ? e.message : "Revocation failed"); }
    finally { setBusyId(null); }
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Premium Access Audit</h1><p className="text-sm text-muted-foreground">Review Premium accounts, verify evidence, and revoke only confirmed unverified grants.</p></div>
      <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        ["Accounts flagged", summary.total_flagged ?? 0],
        ["Verified paid", summary.verified_paid ?? 0],
        ["Authorized manual", summary.authorized_manual ?? 0],
        ["Potentially bug-affected", summary.suspected_unpaid ?? 0],
      ].map(([name, value]) => <Card key={String(name)}><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{name}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{value}</div></CardContent></Card>)}
    </div>
    <Card><CardContent className="flex flex-wrap items-end gap-3 p-4">
      <div className="min-w-[220px] flex-1"><label className="mb-1 block text-sm">Search user</label><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input className="pl-9" value={search} onChange={e => {setPage(1);setSearch(e.target.value)}} placeholder="Name, email, or phone"/></div></div>
      <div><label className="mb-1 block text-sm">Registered from</label><Input type="date" value={from} onChange={e => {setPage(1);setFrom(e.target.value)}}/></div>
      <div><label className="mb-1 block text-sm">Registered to</label><Input type="date" value={to} onChange={e => {setPage(1);setTo(e.target.value)}}/></div>
      <Button variant="outline" onClick={() => {setSearch("");setFrom("");setTo("");setPage(1)}}>Clear filters</Button>
    </CardContent></Card>
    {error && <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5"/>Accounts requiring verification <span className="text-sm font-normal text-muted-foreground">({total})</span></CardTitle></CardHeader><CardContent>
      <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>User</TableHead><TableHead>Registered</TableHead><TableHead>Evidence</TableHead><TableHead>Classification</TableHead><TableHead>Premium expiry</TableHead><TableHead>Action</TableHead></TableRow></TableHeader><TableBody>
        {loading ? <TableRow><TableCell colSpan={6}>Loading audit records…</TableCell></TableRow> : users.length === 0 ? <TableRow><TableCell colSpan={6}>No active Premium accounts matched these filters.</TableCell></TableRow> : users.map(user => <TableRow key={user.id}>
          <TableCell><div className="font-medium">{user.name || "Unnamed user"}</div><div className="text-xs text-muted-foreground">{user.email || user.phone_number || `User #${user.id}`}</div></TableCell>
          <TableCell>{user.registered_at ? new Date(user.registered_at).toLocaleDateString() : "—"}</TableCell>
          <TableCell className="text-xs">Approved: {user.approved_payments_count} · Pending: {user.pending_payments_count} · Active subs: {user.active_subscriptions_count}</TableCell>
          <TableCell><span className={user.classification === "suspected_unpaid" ? "font-semibold text-amber-700" : "text-foreground"}>{label[user.classification]}</span></TableCell>
          <TableCell>{user.premium_expires_at ? new Date(user.premium_expires_at).toLocaleDateString() : "—"}</TableCell>
          <TableCell>{user.can_revoke ? <Button size="sm" variant="destructive" disabled={busyId === user.id} onClick={() => void revoke(user)}><ShieldX className="mr-1 h-4 w-4"/>{busyId === user.id ? "Revoking…" : "Review & revoke"}</Button> : <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4"/>Protected</span>}</TableCell>
        </TableRow>)}
      </TableBody></Table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span>Page {page} · {total} records</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(p => p-1)}>Previous</Button><Button variant="outline" size="sm" disabled={page * 50 >= total || loading} onClick={() => setPage(p => p+1)}>Next</Button></div></div>
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">A missing approved payment is not proof of fraud. Pending receipts and active admin/giveaway grants are protected from this one-click revocation flow. Review account evidence before taking action.</p>
  </div>;
}
