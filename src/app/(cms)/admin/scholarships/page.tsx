"use client";

import React, { useEffect, useState } from "react";
import {
  scholarshipApi,
  scholarshipTypeApi,
  type Scholarship,
  type ScholarshipType,
} from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2, Send, Edit, Trash2 } from "lucide-react";

// Default form state
const emptyForm = {
  title: "",
  description: "",
  country: "",
  deadline: "",
  application_link: "",
  scholarship_type_id: 0,
  requirements: "",
  benefits: "",
  amount: 0,
  currency: "USD",
  education_level: "",
  max_applicants: 0,
  contact_email: "",
  contact_phone: "",
  is_fully_funded: false,
  image: "",
};

export default function AdminScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [scholarshipTypes, setScholarshipTypes] = useState<ScholarshipType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Dialog state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedScholarship, setSelectedScholarship] = useState<Scholarship | null>(null);

  // Form state
  const [formData, setFormData] = useState({ ...emptyForm });

  // ---- Data fetching ----

  const fetchScholarships = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);

      const data = await scholarshipApi.getAll();

      let filtered = data || [];
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (s) =>
            (s.title || "").toLowerCase().includes(q) ||
            (s.description || "").toLowerCase().includes(q) ||
            s.id.toString().includes(q)
        );
      }

      const total = filtered.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filtered.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setScholarships(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch scholarships:", err);
      setError(err?.message || "Failed to load scholarships.");
      setScholarships([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchScholarshipTypes = async () => {
    try {
      const data = await scholarshipTypeApi.getAll();
      setScholarshipTypes(data || []);
    } catch (err) {
      console.error("Failed to fetch scholarship types:", err);
    }
  };

  useEffect(() => {
    fetchScholarships();
    fetchScholarshipTypes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Handlers ----

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchScholarships(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchScholarships(page, searchQuery);
  };

  const resetForm = () => {
    setFormData({ ...emptyForm });
    setSelectedScholarship(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (scholarship: Scholarship) => {
    setSelectedScholarship(scholarship);
    setFormData({
      title: scholarship.title || "",
      description: scholarship.description || "",
      country: scholarship.country || "",
      deadline: scholarship.deadline ? scholarship.deadline.split("T")[0] : "",
      application_link: scholarship.application_link || "",
      scholarship_type_id: scholarship.scholarship_type_id || 0,
      requirements: scholarship.requirements || "",
      benefits: scholarship.benefits || "",
      amount: scholarship.amount || 0,
      currency: scholarship.currency || "USD",
      education_level: scholarship.education_level || "",
      max_applicants: scholarship.max_applicants || 0,
      contact_email: scholarship.contact_email || "",
      contact_phone: scholarship.contact_phone || "",
      is_fully_funded: scholarship.is_fully_funded || false,
      image: scholarship.image || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (scholarship: Scholarship) => {
    setSelectedScholarship(scholarship);
    setIsDeleteOpen(true);
  };

  const openBroadcastDialog = (scholarship: Scholarship) => {
    setSelectedScholarship(scholarship);
    setIsBroadcastOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Scholarship title is required");
      return;
    }
    if (!formData.deadline) {
      toast.error("Deadline is required");
      return;
    }
    try {
      setIsSubmitting(true);
      await scholarshipApi.create({
        ...formData,
        scholarship_type_id: formData.scholarship_type_id || undefined,
      });
      toast.success("Scholarship created successfully!");
      setIsCreateOpen(false);
      resetForm();
      fetchScholarships(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create scholarship");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScholarship) return;
    if (!formData.title.trim()) {
      toast.error("Scholarship title is required");
      return;
    }
    try {
      setIsSubmitting(true);
      await scholarshipApi.update(selectedScholarship.id, {
        ...formData,
        scholarship_type_id: formData.scholarship_type_id || undefined,
      });
      toast.success("Scholarship updated successfully!");
      setIsEditOpen(false);
      resetForm();
      fetchScholarships(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to update scholarship");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedScholarship) return;
    try {
      setIsSubmitting(true);
      await scholarshipApi.delete(selectedScholarship.id);
      toast.success("Scholarship deleted successfully!");
      setIsDeleteOpen(false);
      setSelectedScholarship(null);
      fetchScholarships(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete scholarship");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivate = async (scholarship: Scholarship) => {
    try {
      await scholarshipApi.activate(scholarship.id);
      toast.success("Scholarship activated");
      fetchScholarships(pagination.page, searchQuery);
    } catch {
      toast.error("Failed to activate scholarship");
    }
  };

  const handleDeactivate = async (scholarship: Scholarship) => {
    try {
      await scholarshipApi.deactivate(scholarship.id);
      toast.success("Scholarship deactivated");
      fetchScholarships(pagination.page, searchQuery);
    } catch {
      toast.error("Failed to deactivate scholarship");
    }
  };

  const handleBroadcast = async () => {
    if (!selectedScholarship) return;
    try {
      setIsSubmitting(true);
      const result = await scholarshipApi.sendTelegram(selectedScholarship.id);
      toast.success(result.message || "Scholarship broadcast sent!");
      setIsBroadcastOpen(false);
      setSelectedScholarship(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to broadcast scholarship");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---- Table columns ----

  const columns: Column<Scholarship>[] = [
    {
      key: "id",
      header: "ID",
      render: (s) => <span className="text-muted-foreground">#{s.id}</span>,
    },
    {
      key: "title",
      header: "Title",
      render: (s) => (
        <div className="max-w-[200px]">
          <div className="font-medium truncate">{s.title}</div>
          {s.country && (
            <div className="text-xs text-muted-foreground">{s.country}</div>
          )}
        </div>
      ),
    },
    {
      key: "scholarship_type_id",
      header: "Type",
      render: (s) => {
        const typeName =
          s.type?.type_name ||
          s.scholarship_type?.type_name ||
          scholarshipTypes.find((t) => t.id === s.scholarship_type_id)?.type_name ||
          "-";
        return <Badge variant="outline">{typeName}</Badge>;
      },
    },
    {
      key: "amount",
      header: "Amount",
      render: (s) => (
        <span className="font-medium text-green-600">
          {s.amount ? `${s.currency || "$"}${Number(s.amount).toLocaleString()}` : "-"}
        </span>
      ),
    },
    {
      key: "deadline",
      header: "Deadline",
      render: (s) => {
        if (!s.deadline) return <span className="text-muted-foreground">-</span>;
        const d = new Date(s.deadline);
        const now = new Date();
        const isPast = d < now;
        return (
          <div className={isPast ? "text-red-600 font-medium" : "text-muted-foreground"}>
            {d.toLocaleDateString()}
            {isPast && <span className="text-xs ml-1">(Expired)</span>}
          </div>
        );
      },
    },
    {
      key: "is_active",
      header: "Status",
      render: (s) => {
        const statusLabel = s.status || (s.is_active ? "active" : "inactive");
        const colorMap: Record<string, string> = {
          active: "bg-green-100 text-green-700",
          inactive: "bg-slate-100 text-slate-700",
          expired: "bg-red-100 text-red-700",
          closed: "bg-orange-100 text-orange-700",
        };
        return (
          <div className="flex gap-1 flex-wrap">
            <Badge className={colorMap[statusLabel] || "bg-slate-100 text-slate-700"}>
              {statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1)}
            </Badge>
            {s.is_fully_funded && (
              <Badge className="bg-blue-100 text-blue-700">Fully Funded</Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "created_at",
      header: "Created",
      render: (s) => (
        <div className="text-muted-foreground text-sm">
          {s.created_at ? new Date(s.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  // ---- Shared form fields component ----

  const renderFormFields = () => (
    <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-2">
      {/* Title */}
      <div className="grid gap-2">
        <Label htmlFor="title">
          Title <span className="text-destructive">*</span>
        </Label>
        <Input
          id="title"
          placeholder="Scholarship title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          required
        />
      </div>

      {/* Description */}
      <div className="grid gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          placeholder="Describe the scholarship..."
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          rows={3}
        />
      </div>

      {/* Type + Country */}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="scholarship_type_id">Type</Label>
          <select
            id="scholarship_type_id"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            value={formData.scholarship_type_id}
            onChange={(e) =>
              setFormData({ ...formData, scholarship_type_id: Number(e.target.value) })
            }
          >
            <option value={0}>Select type</option>
            {scholarshipTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.type_name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="country">Country</Label>
          <Input
            id="country"
            placeholder="e.g. Ethiopia"
            value={formData.country}
            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
          />
        </div>
      </div>

      {/* Amount + Currency */}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="amount">Amount</Label>
          <Input
            id="amount"
            type="number"
            placeholder="0"
            value={formData.amount}
            onChange={(e) =>
              setFormData({ ...formData, amount: Number(e.target.value) })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="currency">Currency</Label>
          <select
            id="currency"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
          >
            <option value="USD">USD</option>
            <option value="ETB">ETB</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>

      {/* Deadline + Education Level */}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="deadline">
            Deadline <span className="text-destructive">*</span>
          </Label>
          <Input
            id="deadline"
            type="date"
            value={formData.deadline}
            onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="education_level">Education Level</Label>
          <select
            id="education_level"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            value={formData.education_level}
            onChange={(e) =>
              setFormData({ ...formData, education_level: e.target.value })
            }
          >
            <option value="">Select level</option>
            <option value="high_school">High School</option>
            <option value="undergraduate">Undergraduate</option>
            <option value="graduate">Graduate</option>
            <option value="postgraduate">Postgraduate</option>
            <option value="phd">PhD</option>
            <option value="any">Any</option>
          </select>
        </div>
      </div>

      {/* Application Link */}
      <div className="grid gap-2">
        <Label htmlFor="application_link">Application Link</Label>
        <Input
          id="application_link"
          type="url"
          placeholder="https://..."
          value={formData.application_link}
          onChange={(e) =>
            setFormData({ ...formData, application_link: e.target.value })
          }
        />
      </div>

      {/* Requirements */}
      <div className="grid gap-2">
        <Label htmlFor="requirements">Requirements</Label>
        <Textarea
          id="requirements"
          placeholder="List requirements..."
          value={formData.requirements}
          onChange={(e) =>
            setFormData({ ...formData, requirements: e.target.value })
          }
          rows={2}
        />
      </div>

      {/* Benefits */}
      <div className="grid gap-2">
        <Label htmlFor="benefits">Benefits</Label>
        <Textarea
          id="benefits"
          placeholder="List benefits..."
          value={formData.benefits}
          onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
          rows={2}
        />
      </div>

      {/* Max Applicants + Contact */}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="max_applicants">Max Applicants</Label>
          <Input
            id="max_applicants"
            type="number"
            placeholder="0 = unlimited"
            value={formData.max_applicants}
            onChange={(e) =>
              setFormData({ ...formData, max_applicants: Number(e.target.value) })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="contact_email">Contact Email</Label>
          <Input
            id="contact_email"
            type="email"
            placeholder="email@example.com"
            value={formData.contact_email}
            onChange={(e) =>
              setFormData({ ...formData, contact_email: e.target.value })
            }
          />
        </div>
      </div>

      {/* Contact Phone */}
      <div className="grid gap-2">
        <Label htmlFor="contact_phone">Contact Phone</Label>
        <Input
          id="contact_phone"
          placeholder="+251..."
          value={formData.contact_phone}
          onChange={(e) =>
            setFormData({ ...formData, contact_phone: e.target.value })
          }
        />
      </div>

      {/* Image URL */}
      <div className="grid gap-2">
        <Label htmlFor="image">Image URL</Label>
        <Input
          id="image"
          type="url"
          placeholder="https://example.com/image.jpg"
          value={formData.image}
          onChange={(e) =>
            setFormData({ ...formData, image: e.target.value })
          }
        />
      </div>

      {/* Fully Funded */}
      <div className="flex items-center gap-3 mt-2">
        <input
          type="checkbox"
          id="is_fully_funded"
          checked={formData.is_fully_funded}
          onChange={(e) =>
            setFormData({ ...formData, is_fully_funded: e.target.checked })
          }
          className="h-4 w-4 rounded border-input"
        />
        <Label htmlFor="is_fully_funded" className="cursor-pointer">
          Fully Funded Scholarship
        </Label>
      </div>
    </div>
  );

  // ---- Render ----

  return (
    <>
      <AdminDataTable
        title="Scholarships"
        description="Manage scholarship opportunities. Scholarships past their deadline are automatically deactivated."
        columns={columns}
        data={scholarships}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search scholarships..."
        onAdd={openCreateDialog}
        addLabel="Add Scholarship"
        onDelete={(s) => openDeleteDialog(s)}
        actions={[
          {
            label: "Edit",
            onClick: openEditDialog,
          },
          {
            label: "Activate",
            onClick: handleActivate,
          },
          {
            label: "Deactivate",
            onClick: handleDeactivate,
          },
          {
            label: "📢 Broadcast via Telegram",
            onClick: openBroadcastDialog,
          },
        ]}
        emptyMessage="No scholarships found. Create one to get started."
      />

      {/* ========== CREATE DIALOG ========== */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Scholarship</DialogTitle>
            <DialogDescription>
              Add a new scholarship opportunity. Students with matching preferences will be eligible for Telegram notifications.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate}>
            {renderFormFields()}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Scholarship
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========== EDIT DIALOG ========== */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Scholarship</DialogTitle>
            <DialogDescription>
              Update the details of &ldquo;{selectedScholarship?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit}>
            {renderFormFields()}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Edit className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========== DELETE DIALOG ========== */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Scholarship</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong>&ldquo;{selectedScholarship?.title}&rdquo;</strong>? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Scholarship
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== BROADCAST DIALOG ========== */}
      <Dialog open={isBroadcastOpen} onOpenChange={setIsBroadcastOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Broadcast Scholarship via Telegram</DialogTitle>
            <DialogDescription>
              This will send{" "}
              <strong>&ldquo;{selectedScholarship?.title}&rdquo;</strong> to all students
              whose scholarship preferences match this scholarship&apos;s criteria
              (type, amount, education level).
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type:</span>
              <span className="font-medium">
                {selectedScholarship?.type?.type_name ||
                  selectedScholarship?.scholarship_type?.type_name ||
                  "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount:</span>
              <span className="font-medium text-green-600">
                {selectedScholarship?.amount
                  ? `${selectedScholarship.currency || "$"}${Number(
                      selectedScholarship.amount
                    ).toLocaleString()}`
                  : "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Education Level:</span>
              <span className="font-medium">
                {selectedScholarship?.education_level || "Any"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Deadline:</span>
              <span className="font-medium">
                {selectedScholarship?.deadline
                  ? new Date(selectedScholarship.deadline).toLocaleDateString()
                  : "-"}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsBroadcastOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleBroadcast} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Send to Matched Users
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
