"use client";

import React, { useEffect, useState } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { competitorApi, type Competitor, type CompetitorCategory } from "@/lib/api";
import { Crosshair, RefreshCw, Plus, ExternalLink, Globe, Building2 } from "lucide-react";
import Link from "next/link";

export default function CompetitorsListPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [categories, setCategories] = useState<CompetitorCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<Competitor | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "", slug: "", description: "", website: "", headquarters: "",
    founded_year: "", employee_count: "", funding_stage: "", total_funding: "",
    key_investors: "", market_share: "", target_audience: "", business_model: "",
    category_id: "__none__", logo_url: "",
  });

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true); setError(null);
      
      // Helper to wrap calls
      const safeCall = async <T,>(call: Promise<T>, fallback: T): Promise<T> => {
        try {
          return await call;
        } catch {
          return fallback;
        }
      };

      const [compData, catData] = await Promise.all([
        safeCall(competitorApi.getAll(), []),
        safeCall(competitorApi.getCategories(), []),
      ]);
      setCompetitors(Array.isArray(compData) ? compData : []);
      setCategories(Array.isArray(catData) ? catData : []);
    } catch (err: any) {
      setError(err?.message || "Failed to load competitors");
      toast.error(err?.message || "Failed to load competitors");
    } finally { setLoading(false); }
  };

  const validCategories = categories.filter((c) => c && c.id);

  const handleSearch = (query: string) => setSearchQuery(query);

  const filtered = competitors.filter(c =>
    !searchQuery || c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const paginated = filtered.slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit);
  const totalPages = Math.ceil(filtered.length / pagination.limit);

  const resetForm = () => setForm({
    name: "", slug: "", description: "", website: "", headquarters: "",
    founded_year: "", employee_count: "", funding_stage: "", total_funding: "",
    key_investors: "", market_share: "", target_audience: "", business_model: "",
    category_id: "__none__", logo_url: "",
  });

  const openCreate = () => { resetForm(); setIsCreateOpen(true); };
  const openEdit = (c: Competitor) => {
    setSelected(c);
    setForm({
      name: c.name, slug: c.slug || "", description: c.description || "", website: c.website || "",
      headquarters: c.headquarters || "", founded_year: c.founded_year ? String(c.founded_year) : "",
      employee_count: c.employee_count || "", funding_stage: c.funding_stage || "",
      total_funding: c.total_funding || "", key_investors: c.key_investors || "",
      market_share: c.market_share || "", target_audience: c.target_audience || "",
      business_model: c.business_model || "",
      category_id: c.category_id ? String(c.category_id) : "__none__",
      logo_url: c.logo_url || "",
    });
    setIsEditOpen(true);
  };
  const openDelete = (c: Competitor) => { setSelected(c); setIsDeleteOpen(true); };

  const handleCreate = async () => {
    try {
      setIsSubmitting(true);
      await competitorApi.create({
        ...form,
        founded_year: form.founded_year ? Number(form.founded_year) : undefined,
        category_id: form.category_id && form.category_id !== "__none__" ? Number(form.category_id) : undefined,
      });
      toast.success("Competitor created");
      setIsCreateOpen(false);
      fetchData();
    } catch (err: any) { toast.error(err.message || "Failed to create"); }
    finally { setIsSubmitting(false); }
  };

  const handleEdit = async () => {
    if (!selected) return;
    try {
      setIsSubmitting(true);
       await competitorApi.update(String(selected.id), {
        ...form,
        founded_year: form.founded_year ? Number(form.founded_year) : undefined,
        category_id: form.category_id && form.category_id !== "__none__" ? Number(form.category_id) : undefined,
      });
      toast.success("Competitor updated");
      setIsEditOpen(false);
      setSelected(null);
      fetchData();
    } catch (err: any) { toast.error(err.message || "Failed to update"); }
    finally { setIsSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!selected) return;
    try {
      setIsSubmitting(true);
      await competitorApi.delete(selected.id);
      toast.success("Competitor deleted");
      setIsDeleteOpen(false);
      setSelected(null);
      fetchData();
    } catch (err: any) { toast.error(err.message || "Failed to delete"); }
    finally { setIsSubmitting(false); }
  };

  const columns: Column<Competitor>[] = [
    { key: "name", header: "Name", render: (c) => (
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">{c.name?.charAt(0) || "?"}</div>
        <div>
          <Link href={`/admin/competitors/${c.id}`} className="font-semibold text-slate-900 hover:text-[#594fb6] text-sm">{c.name}</Link>
          <p className="text-xs text-slate-400">{c.business_model || "N/A"}</p>
        </div>
      </div>
    )},
    { key: "category", header: "Category", render: (c) => (
      c.category ? <Badge variant="outline" className="text-xs">{c.category.name}</Badge> : <span className="text-slate-400 text-xs">-</span>
    )},
    { key: "market_share", header: "Market Share", render: (c) => <span className="text-sm text-slate-600">{c.market_share || "-"}</span>},
    { key: "funding", header: "Funding", render: (c) => <span className="text-sm text-slate-600">{c.funding_stage || "-"}</span>},
    { key: "website", header: "Website", render: (c) => c.website ? (
      <a href={c.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm">
        <Globe className="h-3 w-3" /> Visit
      </a>
    ) : <span className="text-slate-400 text-sm">-</span>},
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900">Competitors</h1>
          </div>
          <p className="text-slate-500 mt-1">Track and manage competitor intelligence.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Competitor
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm">
        <AdminDataTable
          title="All Competitors"
          description="Tracked competitors and their intelligence data."
          data={paginated}
          columns={columns}
          loading={loading}
          error={error}
          pagination={{ page: pagination.page, limit: pagination.limit, total: filtered.length, totalPages }}
          onPageChange={(p) => setPagination(prev => ({ ...prev, page: p }))}
          onRetry={fetchData}
          onSearch={handleSearch}
          onAdd={openCreate}
          onEdit={openEdit}
          onDelete={openDelete}
          addLabel="Add Competitor"
          emptyMessage="No competitors found. Add one to start tracking."
        />
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Competitor</DialogTitle>
            <DialogDescription>Track a new competitor in the intelligence system.</DialogDescription>
          </DialogHeader>
          <CompetitorForm form={form} setForm={setForm} categories={validCategories} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={isSubmitting} className="bg-[#594fb6] hover:bg-[#4a41a0]">
              {isSubmitting ? "Creating..." : "Create Competitor"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Competitor</DialogTitle>
            <DialogDescription>Update competitor information.</DialogDescription>
          </DialogHeader>
          <CompetitorForm form={form} setForm={setForm} categories={validCategories} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={isSubmitting} className="bg-[#594fb6] hover:bg-[#4a41a0]">
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Competitor</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selected?.name}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CompetitorForm({ form, setForm, categories }: {
  form: any;
  setForm: (f: any) => void;
  categories: CompetitorCategory[];
}) {
  const update = (key: string, value: any) => setForm({ ...form, [key]: value });

  return (
    <div className="space-y-4 py-2">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Name *</Label>
          <Input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Acme Corp" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Slug</Label>
          <Input value={form.slug} onChange={(e) => update("slug", e.target.value)} placeholder="acme-corp" className="h-10" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-bold text-slate-700">Description</Label>
        <Textarea value={form.description} onChange={(e) => update("description", e.target.value)} rows={2} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Website</Label>
          <Input value={form.website} onChange={(e) => update("website", e.target.value)} placeholder="https://example.com" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Headquarters</Label>
          <Input value={form.headquarters} onChange={(e) => update("headquarters", e.target.value)} placeholder="e.g. Addis Ababa" className="h-10" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Founded Year</Label>
          <Input type="number" value={form.founded_year} onChange={(e) => update("founded_year", e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Employee Count</Label>
          <Input value={form.employee_count} onChange={(e) => update("employee_count", e.target.value)} placeholder="e.g. 50-200" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Category</Label>
           <Select value={form.category_id || undefined} onValueChange={(v) => update("category_id", v)}>
             <SelectTrigger className="h-10"><SelectValue placeholder="Select category" /></SelectTrigger>
             <SelectContent>
               <SelectItem value="__none__">None</SelectItem>
               {categories.map((cat) => (
                 <SelectItem key={cat.id} value={String(cat.id)}>{cat.name}</SelectItem>
               ))}
             </SelectContent>
           </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Funding Stage</Label>
          <Input value={form.funding_stage} onChange={(e) => update("funding_stage", e.target.value)} placeholder="e.g. Series A" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Total Funding</Label>
          <Input value={form.total_funding} onChange={(e) => update("total_funding", e.target.value)} placeholder="e.g. $5M" className="h-10" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Target Audience</Label>
          <Input value={form.target_audience} onChange={(e) => update("target_audience", e.target.value)} placeholder="e.g. Students" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Business Model</Label>
          <Input value={form.business_model} onChange={(e) => update("business_model", e.target.value)} placeholder="e.g. B2C SaaS" className="h-10" />
        </div>
      </div>
    </div>
  );
}
