"use client";

import { useEffect, useState, type FormEvent } from "react";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import { Upload, Loader2, Image as ImageIcon, ExternalLink, ArrowUp, ArrowDown, X } from "lucide-react";

type Department = { id: number; name: string };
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

export default function AdminPastPapersPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [sets, setSets] = useState<PaperSet[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [title, setTitle] = useState("");
  const [yearEc, setYearEc] = useState("2018");
  const [files, setFiles] = useState<File[]>([]);
  const [publishNow, setPublishNow] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response: any = await fetchApi("/admin/past-papers");
      const data = response?.data ?? response;
      setDepartments(data?.departments ?? []);
      setSets(data?.sets ?? []);
    } catch (error: any) {
      toast.error(error?.message || "Could not load past papers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const moveFile = (index: number, direction: -1 | 1) => {\n    setFiles((current) => {\n      const target = index + direction;\n      if (target < 0 || target >= current.length) return current;\n      const next = [...current];\n      [next[index], next[target]] = [next[target], next[index]];\n      return next;\n    });\n  };\n\n  const removeFile = (index: number) => setFiles((current) => current.filter((_, i) => i !== index));\n\n  const submit = async (event: FormEvent<HTMLFormElement>) => {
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
      await load();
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
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Could not update publication status");
    }
  };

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
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="">Select department</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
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
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Existing past papers</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading past papers…</div>
        ) : sets.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No past papers found.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sets.map((set) => (
              <div key={set.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{set.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{set.department_name} · {set.year_ec} E.C. · {set.question_count} questions · {set.free_count} free</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${set.is_published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{set.is_published ? "Published" : "Draft"}</span>
                  <button type="button" onClick={() => void togglePublication(set)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    {set.is_published ? "Unpublish" : "Publish"}
                  </button>
                  {set.is_published && <a href={`https://ofijan.com/past-papers/${set.slug}`} target="_blank" rel="noreferrer" className="text-violet-700 hover:text-violet-900" aria-label="Open past paper"><ExternalLink className="h-4 w-4" /></a>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
