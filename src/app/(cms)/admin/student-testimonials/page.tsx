"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Check, Eye, Loader2, Pencil, RefreshCw, Search, Star, StarOff, Trash2, X } from "lucide-react";
import {
  availableActions,
  displayName,
  statusLabel,
  studentTestimonialsApi,
  type FeaturedFilter,
  type StatusFilter,
  type StudentTestimonial,
  type TestimonialAction,
  type TestimonialStats,
} from "@/lib/student-testimonials";
import { describeLoadError } from "@/lib/admin-load-error";

const FILTERS: { label: string; status: StatusFilter; featured: FeaturedFilter }[] = [
  { label: "All", status: "all", featured: "any" },
  { label: "Pending", status: "pending", featured: "any" },
  { label: "Approved", status: "approved", featured: "any" },
  { label: "Rejected", status: "rejected", featured: "any" },
  { label: "Featured", status: "all", featured: "featured" },
  { label: "Not featured", status: "all", featured: "not_featured" },
];

const ACTION_DONE: Record<TestimonialAction, string> = {
  approve: "Approved",
  reject: "Rejected",
  feature: "Now on the homepage",
  unfeature: "Removed from the homepage",
};

function statusVariant(status: StudentTestimonial["status"]) {
  if (status === "approved") return "success" as const;
  if (status === "rejected") return "destructive" as const;
  return "secondary" as const;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

function Rating({ value }: { value: number | null }) {
  if (!value || value < 1 || value > 5) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap text-sm" aria-label={`${value} out of 5`}>
      {"★".repeat(value)}
      <span className="text-muted-foreground">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export default function StudentTestimonialsPage() {
  const [filter, setFilter] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<StudentTestimonial[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<TestimonialStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [viewing, setViewing] = useState<StudentTestimonial | null>(null);
  const [editing, setEditing] = useState<StudentTestimonial | null>(null);
  const [editText, setEditText] = useState("");
  const [editName, setEditName] = useState("");
  const [editExam, setEditExam] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<StudentTestimonial | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const f = FILTERS[filter];
    try {
      const [list, s] = await Promise.all([
        studentTestimonialsApi.list({ status: f.status, featured: f.featured, search, page }),
        studentTestimonialsApi.stats(),
      ]);
      setRows(list.data);
      setLastPage(Math.max(1, list.meta.last_page));
      setTotal(list.meta.total);
      setStats(s);
    } catch (err) {
      setLoadError(describeLoadError(err, "student testimonials"));
    } finally {
      setLoading(false);
    }
  }, [filter, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Wait for typing to pause before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const runAction = async (t: StudentTestimonial, action: TestimonialAction) => {
    setBusyId(t.id);
    try {
      await studentTestimonialsApi.act(t.id, action);
      toast.success(ACTION_DONE[action]);
      setViewing(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "That didn't work. Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (t: StudentTestimonial) => {
    setEditing(t);
    setEditText(t.testimonial);
    setEditName(t.student_name ?? "");
    setEditExam(t.course_or_exam ?? "");
  };

  const saveEdit = async () => {
    if (!editing) return;
    const fields: Record<string, string> = {};
    if (editText.trim() !== editing.testimonial) fields.testimonial = editText.trim();
    if (editName.trim() !== (editing.student_name ?? "")) fields.student_name = editName.trim();
    if (editExam.trim() !== (editing.course_or_exam ?? "")) fields.course_or_exam = editExam.trim();
    if (Object.keys(fields).length === 0) {
      setEditing(null);
      return;
    }
    if (fields.testimonial !== undefined && fields.testimonial.length < 10) {
      toast.error("The review needs at least 10 characters.");
      return;
    }
    setSaving(true);
    try {
      await studentTestimonialsApi.update(editing.id, fields);
      toast.success("Changes saved");
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the changes."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await studentTestimonialsApi.remove(deleting.id);
      toast.success("Testimonial deleted");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete it."));
    } finally {
      setBusyId(null);
    }
  };

  const featuredCount = stats?.featured ?? 0;
  const featuredLimit = stats?.featured_limit ?? 3;

  const renderActions = (t: StudentTestimonial, compact: boolean) => {
    const { actions, featureBlockedReason } = availableActions(t, stats);
    const busy = busyId === t.id;
    const size = compact ? "sm" : "default";
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {actions.includes("approve") && (
          <Button size={size} variant="success" disabled={busy} onClick={() => runAction(t, "approve")}>
            <Check className="mr-1 h-4 w-4" /> Approve
          </Button>
        )}
        {actions.includes("reject") && (
          <Button size={size} variant="outline" disabled={busy} onClick={() => runAction(t, "reject")}>
            <X className="mr-1 h-4 w-4" /> Reject
          </Button>
        )}
        {actions.includes("feature") && (
          <Button size={size} variant="outline" disabled={busy} onClick={() => runAction(t, "feature")}>
            <Star className="mr-1 h-4 w-4" /> Feature
          </Button>
        )}
        {actions.includes("unfeature") && (
          <Button size={size} variant="outline" disabled={busy} onClick={() => runAction(t, "unfeature")}>
            <StarOff className="mr-1 h-4 w-4" /> Unfeature
          </Button>
        )}
        {!compact && featureBlockedReason && t.status === "approved" && (
          <span className="text-xs text-muted-foreground">Can't feature: {featureBlockedReason.toLowerCase()}</span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Student Testimonials</h1>
          <p className="text-sm text-muted-foreground">
            Reviews students write for the &ldquo;What our students say&rdquo; section of ofijan.com. Exam ratings
            and bug reports are on the Exam feedback page.
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { label: "Total", value: stats?.total },
          { label: "Pending", value: stats?.pending },
          { label: "Approved", value: stats?.approved },
          { label: "Rejected", value: stats?.rejected },
          { label: "Featured", value: stats ? `${stats.featured} of ${stats.featured_limit}` : undefined },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              {stats ? (
                <p className="text-2xl font-semibold">{s.value}</p>
              ) : (
                <Skeleton className="mt-1 h-7 w-12" />
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Homepage reviews</CardTitle>
          <CardDescription>
            Featuring a review makes it public on the ofijan.com homepage. Up to {featuredLimit} can be featured, and
            only approved Exit Exam or GAT reviews qualify. {featuredCount} of {featuredLimit} slots are in use; any
            free slots are filled with the newest approved reviews.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f, i) => (
              <Button
                key={f.label}
                size="sm"
                variant={filter === i ? "default" : "outline"}
                onClick={() => {
                  setFilter(i);
                  setPage(1);
                }}
              >
                {f.label}
              </Button>
            ))}
            <div className="relative ml-auto w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search name, text or exam"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search testimonials"
              />
            </div>
          </div>

          {loadError ? (
            <div className="rounded-md border border-destructive/40 p-6 text-center">
              <p className="text-sm">{loadError}</p>
              <Button className="mt-3" size="sm" variant="outline" onClick={load}>
                Try again
              </Button>
            </div>
          ) : loading && rows.length === 0 ? (
            <div className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {search ? "No testimonials match this search." : "No testimonials in this view yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead className="min-w-[260px]">Review</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {t.student_avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={t.student_avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-medium">
                              {displayName(t).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{displayName(t)}</p>
                            {t.department && <p className="text-xs text-muted-foreground">{t.department}</p>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="line-clamp-2 text-sm">{t.testimonial}</p>
                        {t.edited_at && <p className="text-xs text-muted-foreground">Edited</p>}
                      </TableCell>
                      <TableCell className="text-sm">{t.course_or_exam || "—"}</TableCell>
                      <TableCell>
                        <Rating value={t.rating} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{formatDate(t.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={statusVariant(t.status)}>{statusLabel(t.status)}</Badge>
                          {t.is_featured && (
                            <Badge variant="outline">
                              <Star className="mr-1 h-3 w-3" /> Featured
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => setViewing(t)} aria-label="View">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(t)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleting(t)} aria-label="Delete">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                          {renderActions(t, true)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {lastPage > 1 && (
            <div className="flex justify-center">
              <Pagination currentPage={page} totalPages={lastPage} onPageChange={setPage} totalItems={total} pageSize={20} />
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle>{displayName(viewing)}</DialogTitle>
                <DialogDescription>
                  {[viewing.course_or_exam, viewing.department, formatDate(viewing.created_at)].filter(Boolean).join(", ")}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant={statusVariant(viewing.status)}>{statusLabel(viewing.status)}</Badge>
                  {viewing.is_featured && <Badge variant="outline">Featured on homepage</Badge>}
                  <Rating value={viewing.rating} />
                </div>
                <p className="whitespace-pre-wrap text-sm">{viewing.testimonial}</p>
                {viewing.original_testimonial && viewing.original_testimonial !== viewing.testimonial && (
                  <div className="rounded-md bg-muted p-3">
                    <p className="text-xs font-medium text-muted-foreground">Student&apos;s original words</p>
                    <p className="whitespace-pre-wrap text-sm">{viewing.original_testimonial}</p>
                  </div>
                )}
                {viewing.account && (
                  <p className="text-xs text-muted-foreground">Account: {viewing.account.name}</p>
                )}
              </div>
              <DialogFooter className="sm:justify-start">{renderActions(viewing, false)}</DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && !saving && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit testimonial</DialogTitle>
            <DialogDescription>
              Fix spelling or remove private details only. The student&apos;s original words are kept and shown to
              admins.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edit-text">Review</Label>
              <Textarea id="edit-text" rows={5} value={editText} onChange={(e) => setEditText(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="edit-name">Name shown</Label>
                <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-exam">Exam</Label>
                <Input id="edit-exam" value={editExam} onChange={(e) => setEditExam(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(open) => !open && busyId === null && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this testimonial?</DialogTitle>
            <DialogDescription>
              {deleting ? `${displayName(deleting)}'s review will be removed from the CMS and the website.` : ""}
              {deleting?.is_featured ? " It is featured on the homepage now." : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={busyId !== null}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={busyId !== null}>
              {busyId !== null && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
