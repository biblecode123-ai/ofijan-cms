"use client";

import { useEffect, useState, type FormEvent } from "react";
import { fetchApi, categoryApi, departmentApi } from "@/lib/api";
import { toast } from "sonner";
import { Upload, Loader2, Image as ImageIcon, ExternalLink, ArrowUp, ArrowDown, X, Search, Pencil, Trash2 } from "lucide-react";

type Department = { id: number; name: string; exam_category_id?: number | null; category_id?: number | null };
type PaperSet = {
  id: number;
  title: string;
  slug: string;
  department_id: number;
  department_name: string | null;
  year_ec: number;
  question_count: number;
  free_count: number;
  is_published: boolean;
};
type Pagination = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

const PAGE_SIZE = 10;
const EMPTY_PAGINATION: Pagination = { current_page: 1, last_page: 1, per_page: PAGE_SIZE, total: 0 };

export default function AdminPastPapersPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [sets, setSets] = useState<PaperSet[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [deptSearch, setDeptSearch] = useState("");
  const [title, setTitle] = useState("");
  const [yearEc, setYearEc] = useState("2018");
  const [files, setFiles] = useState<File[]>([]);
  const [publishNow, setPublishNow] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [listSearch, setListSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pagination, setPagination] = useState<Pagination>(EMPTY_PAGINATION);
  const [editing, setEditing] = useState<PaperSet | null>(null);
  const [editDepartmentId, setEditDepartmentId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editYearEc, setEditYearEc] = useState("2018");
  const [editPublished, setEditPublished] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadDepartments = async () => {
    try {
      const [categoriesRes, deptsRes] = await Promise.allSettled([
        categoryApi.getAll(),
        departmentApi.getAllSimple(),
      ]);

      let rawDepts: Department[] = [];
      if (deptsRes.status === "fulfilled") {
        const dData: any = deptsRes.value;
        rawDepts = Array.isArray(dData) ? dData : (dData?.data ?? []);
      }

      if (rawDepts.length === 0) {
        try {
          const res: any = await fetchApi("/admin/past-papers?per_page=1");
          const data = res?.data ?? res;
          if (Array.isArray(data?.departments)) rawDepts = data.departments;
        } catch {
          // keep empty department list
        }
      }

      let categories: any[] = [];
      if (categoriesRes.status === "fulfilled") {
        const cData: any = categoriesRes.value;
        categories = Array.isArray(cData) ? cData : (cData?.data ?? []);
      }

      const exitCategory = categories.find((c: any) => {
        const name = (c.name || c.category_name || "").toLowerCase().trim();
        const slug = (c.slug || "").toLowerCase().trim();
        return slug === "exit-exam" || slug === "exitexam" || name.includes("exit exam") || name.includes("exit");
      });
      const exitCatId = exitCategory ? exitCategory.id : null;

      const exitDepts = rawDepts.filter((d: any) => {
        const deptCatId = Number(d.exam_category_id ?? d.category_id);
        return exitCatId ? deptCatId === Number(exitCatId) : true;
      });

      setDepartments(exitDepts.length > 0 ? exitDepts : rawDepts);
    } catch {
      // keep empty department list
    }
  };

  const loadSets = async (targetPage: number, searchTerm: string) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(targetPage),
        per_page: String(PAGE_SIZE),
      });
      if (searchTerm.trim()) query.set("search", searchTerm.trim());

      const response: any = await fetchApi(`/admin/past-papers?${query.toString()}`);
      const data = response?.data ?? response;
      const incoming: PaperSet[] = Array.isArray(data?.sets) ? data.sets : [];
      const meta = data?.pagination;

      if (meta) {
        setSets(incoming);
        setPagination({
          current_page: Number(meta.current_page) || 1,
          last_page: Math.max(1, Number(meta.last_page) || 1),
          per_page: Number(meta.per_page) || PAGE_SIZE,
          total: Number(meta.total) || 0,
        });
        return;
      }

      // Fallback when an older backend ignores page/search parameters.
      const term = searchTerm.trim().toLowerCase();
      const filtered = term
        ? incoming.filter((set) =>
            [set.title, set.department_name ?? "", String(set.year_ec), set.slug].some((value) =>
              value.toLowerCase().includes(term)
            )
          )
        : incoming;
      const total = filtered.length;
      const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const current = Math.min(Math.max(1, targetPage), lastPage);
      setSets(filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE));
      setPagination({ current_page: current, last_page: lastPage, per_page: PAGE_SIZE, total });
      if (current !== targetPage) setPage(current);
    } catch (error: any) {
      toast.error(error?.message || "Could not load past papers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDepartments();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(listSearch.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [listSearch]);

  useEffect(() => {
    void loadSets(page, debouncedSearch);
  }, [page, debouncedSearch]);

  const refresh = async (targetPage = page) => {
    if (targetPage !== page) {
      setPage(targetPage);
      return;
    }
    await loadSets(targetPage, debouncedSearch);
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    setFiles((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeFile = (index: number) => setFiles((current) => current.filter((_, i) => i !== index));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!departmentId || !title.trim() || !yearEc || files.length === 0) {
      toast.error("Choose a department, enter the paper details, and upload at least one image.");
      return;
    }
    if (files.some((file) => !file.type.startsWith("image/"))) {
      toast.error("Only image files are accepted.");
      return;
    }

    const form = new FormData();
    form.append("department_id", departmentId);
    form.append("title", title.trim());
    form.append("year_ec", yearEc);
    form.append("kind", "exit-exam-mock");
    form.append("is_published", publishNow ? "1" : "0");
    files.forEach((file) => form.append("images[]", file));

    setSaving(true);
    try {
      const response: any = await fetchApi("/admin/past-papers", { method: "POST", body: form });
      const data = response?.data ?? response;
      toast.success(`Created ${data?.question_count ?? files.length} image questions. First 10 are free.`);
      setTitle("");
      setFiles([]);
      const input = document.getElementById("past-paper-images") as HTMLInputElement | null;
      if (input) input.value = "";
      await refresh(1);
    } catch (error: any) {
      toast.error(error?.message || "Failed to create past paper");
    } finally {
      setSaving(false);
    }
  };

  const togglePublication = async (set: PaperSet) => {
    try {
      await fetchApi(`/admin/past-papers/${set.id}/publication`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !set.is_published }),
      });
      toast.success(set.is_published ? "Past paper unpublished" : "Past paper published");
      await refresh();
    } catch (error: any) {
      toast.error(error?.message || "Could not update publication status");
    }
  };

  const openEdit = (set: PaperSet) => {
    setEditing(set);
    setEditDepartmentId(String(set.department_id ?? ""));
    setEditTitle(set.title);
    setEditYearEc(String(set.year_ec));
    setEditPublished(set.is_published);
  };

  const saveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    if (!editDepartmentId || !editTitle.trim() || !editYearEc) {
      toast.error("Choose a department and enter the paper title and year.");
      return;
    }

    setEditSaving(true);
    try {
      await fetchApi(`/admin/past-papers/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          department_id: Number(editDepartmentId),
          title: editTitle.trim(),
          year_ec: Number(editYearEc),
          is_published: editPublished,
        }),
      });
      toast.success("Past paper updated");
      setEditing(null);
      await refresh();
    } catch (error: any) {
      toast.error(error?.message || "Failed to update past paper");
    } finally {
      setEditSaving(false);
    }
  };

  const deletePaper = async (set: PaperSet) => {
    if (!window.confirm(`Delete "${set.title}"? Its questions and images will also be removed.`)) return;
    setDeletingId(set.id);
    try {
      await fetchApi(`/admin/past-papers/${set.id}`, { method: "DELETE" });
      toast.success("Past paper deleted");
      if (sets.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await refresh();
      }
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete past paper");
    } finally {
      setDeletingId(null);
    }
  };

  const editDepartmentKnown = departments.some((d) => String(d.id) === editDepartmentId);
  const firstItem = pagination.total === 0 ? 0 : (pagination.current_page - 1) * pagination.per_page + 1;
  const lastItem = Math.min(pagination.current_page * pagination.per_page, pagination.total);

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Image-based past papers</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload one screenshot per question. File order becomes question order. The first 10 questions are free; later questions are Premium.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Department
            <div className="relative mb-1.5">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search department..."
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">Select department</option>
              {departments
                .filter((d) => !deptSearch.trim() || d.name.toLowerCase().includes(deptSearch.toLowerCase().trim()))
                .map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Paper title
            <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Exit Exam Mock 1" className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Ethiopian year (E.C.)
            <input type="number" min="2000" max="2200" value={yearEc} onChange={(e) => setYearEc(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-violet-300 bg-violet-50/50 px-6 py-9 text-center hover:bg-violet-50">
          <Upload className="mb-2 h-7 w-7 text-violet-700" />
          <span className="font-semibold text-slate-800">Choose question screenshots</span>
          <span className="mt-1 text-xs text-slate-500">JPG, PNG or WebP · up to 20 MB each · select files in question order</span>
          <input id="past-paper-images" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="mt-4 block max-w-full text-sm" />
        </label>

        {files.length > 0 && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <div className="mb-2 flex items-center gap-2 font-semibold"><ImageIcon className="h-4 w-4" /> {files.length} questions selected</div>
            <ol className="max-h-56 space-y-1 overflow-y-auto">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5">
                  <span className="w-7 shrink-0 text-xs font-bold text-slate-500">{index + 1}.</span>
                  <span className="min-w-0 flex-1 truncate text-xs">{file.name}</span>
                  <button type="button" onClick={() => moveFile(index, -1)} disabled={index === 0} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label={`Move ${file.name} up`}><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => moveFile(index, 1)} disabled={index === files.length - 1} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label={`Move ${file.name} down`}><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => removeFile(index)} className="rounded p-1 text-rose-600 hover:bg-rose-50" aria-label={`Remove ${file.name}`}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} className="rounded border-slate-300" />
            Publish immediately after upload
          </label>
          <button type="submit" disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {saving ? "Uploading questions…" : "Create past paper"}
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">
            Existing past papers
            {pagination.total > 0 && <span className="ml-2 text-xs font-normal text-slate-500">({pagination.total})</span>}
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search title, department, year..."
              aria-label="Search past papers"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
            />
            {listSearch && (
              <button
                type="button"
                onClick={() => setListSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading past papers…</div>
        ) : sets.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {debouncedSearch ? "No past papers match your search." : "No past papers found."}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sets.map((set) => (
              <div key={set.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{set.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{set.department_name} · {set.year_ec} E.C. · {set.question_count} questions · {set.free_count} free</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${set.is_published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{set.is_published ? "Published" : "Draft"}</span>
                  <button type="button" onClick={() => void togglePublication(set)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    {set.is_published ? "Unpublish" : "Publish"}
                  </button>
                  <button type="button" onClick={() => openEdit(set)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" aria-label={`Edit ${set.title}`}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button type="button" onClick={() => void deletePaper(set)} disabled={deletingId === set.id} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50" aria-label={`Delete ${set.title}`}>
                    {deletingId === set.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete
                  </button>
                  {set.is_published && <a href={`https://ofijan.com/past-papers/${set.slug}`} target="_blank" rel="noreferrer" className="text-violet-700 hover:text-violet-900" aria-label="Open past paper"><ExternalLink className="h-4 w-4" /></a>}
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && pagination.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>Showing {firstItem}–{lastItem} of {pagination.total}</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1 || loading} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                Previous
              </button>
              <span>Page {pagination.current_page} of {pagination.last_page}</span>
              <button type="button" onClick={() => setPage(Math.min(pagination.last_page, page + 1))} disabled={page >= pagination.last_page || loading} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label="Edit past paper">
          <form onSubmit={saveEdit} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Edit past paper</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close edit dialog">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">Questions and images stay the same. Change the paper details below.</p>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700">
              Department
              <select value={editDepartmentId} onChange={(e) => setEditDepartmentId(e.target.value)} required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
                <option value="">Select department</option>
                {!editDepartmentKnown && editDepartmentId && (
                  <option value={editDepartmentId}>{editing.department_name || "Current department"}</option>
                )}
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>{department.name}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700">
              Paper title
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700">
              Ethiopian year (E.C.)
              <input type="number" min="2000" max="2200" value={editYearEc} onChange={(e) => setEditYearEc(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={editPublished} onChange={(e) => setEditPublished(e.target.checked)} className="rounded border-slate-300" />
              Published
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
                {editSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
