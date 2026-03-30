"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Edit, Trash2, Send, GraduationCap } from "lucide-react";
import { scholarshipTypeApi, ScholarshipType } from "@/lib/api";

export default function ScholarshipTypesPage() {
  const [types, setTypes] = useState<ScholarshipType[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Selected type state
  const [selectedType, setSelectedType] = useState<ScholarshipType | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    type_name: "",
    description: "",
    telegram_channel_id: "",
    is_active: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchTypes();
  }, []);

  const fetchTypes = async () => {
    try {
      setLoading(true);
      const data = await scholarshipTypeApi.getAll();
      setTypes(data);
    } catch (error) {
      console.error("Failed to fetch scholarship types:", error);
      toast.error("Failed to load scholarship types.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      if (!formData.type_name.trim()) {
        toast.error("Type name is required");
        return;
      }
      setIsSubmitting(true);
      await scholarshipTypeApi.create(formData);
      toast.success("Scholarship type created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchTypes();
    } catch (error: any) {
      toast.error(error.message || "Failed to create scholarship type");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedType) return;
    try {
      if (!formData.type_name.trim()) {
        toast.error("Type name is required");
        return;
      }
      setIsSubmitting(true);
      await scholarshipTypeApi.update(selectedType.id, formData);
      toast.success("Scholarship type updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchTypes();
    } catch (error: any) {
      toast.error(error.message || "Failed to update scholarship type");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedType) return;
    try {
      setIsSubmitting(true);
      await scholarshipTypeApi.delete(selectedType.id);
      toast.success("Scholarship type deleted successfully");
      setIsDeleteOpen(false);
      fetchTypes();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete scholarship type");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ 
      type_name: "", 
      description: "", 
      telegram_channel_id: "", 
      is_active: true 
    });
    setSelectedType(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (type: ScholarshipType) => {
    setSelectedType(type);
    setFormData({
      type_name: type.type_name,
      description: type.description || "",
      telegram_channel_id: type.telegram_channel_id || "",
      is_active: type.is_active,
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (type: ScholarshipType) => {
    setSelectedType(type);
    setIsDeleteOpen(true);
  };

  const columns: Column<ScholarshipType>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "type_name",
      header: "Type Name",
      render: (item) => (
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-indigo-500" />
          <span className="font-medium text-slate-900">{item.type_name}</span>
        </div>
      )
    },
    {
      key: "description",
      header: "Description",
      render: (item) => (
        <span className="text-slate-500 text-sm truncate max-w-[200px] block">
          {item.description || "-"}
        </span>
      )
    },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        <span className={`text-xs px-2 py-0.5 rounded-full border ${
          item.is_active 
            ? "bg-green-50 text-green-600 border-green-100" 
            : "bg-slate-50 text-slate-400 border-slate-100"
        }`}>
          {item.is_active ? "Active" : "Inactive"}
        </span>
      )
    },
    {
      key: "telegram_channel_id",
      header: "Telegram Channel",
      render: (item) => (
        <div className="flex items-center gap-2">
          {item.telegram_channel_id ? (
            <>
              <Send className="h-3 w-3 text-blue-500" />
              <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                {item.telegram_channel_id}
              </span>
            </>
          ) : (
            <span className="text-xs text-slate-400 italic">Not configured</span>
          )}
        </div>
      )
    }
  ];

  const actions = [
    {
      label: "Edit",
      icon: Edit,
      onClick: openEditDialog,
    },
    {
      label: "Delete",
      icon: Trash2,
      onClick: openDeleteDialog,
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Scholarship Types"
        description="Manage scholarship categories (types) and configure their Telegram broadcast channels."
        data={types}
        columns={columns}
        actions={actions}
        loading={loading}
        onAdd={openCreateDialog}
        addLabel="Create Type"
        emptyMessage="No scholarship types found. Create one to get started."
      />

      {/* CREATE DIALOG */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Scholarship Type</DialogTitle>
            <DialogDescription>
              Add a new type categorization for scholarship opportunities.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Type Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.type_name}
                onChange={(e) => setFormData({ ...formData, type_name: e.target.value })}
                placeholder="e.g. Full Funding, Partial Funding, Master's"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-desc">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of this scholarship type..."
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-telegram">Telegram Channel ID</Label>
              <div className="relative">
                <Send className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="create-telegram"
                  className="pl-10"
                  value={formData.telegram_channel_id}
                  onChange={(e) => setFormData({ ...formData, telegram_channel_id: e.target.value })}
                  placeholder="@your_channel_username"
                />
              </div>
              <p className="text-[10px] text-slate-500 italic">
                Format: @channelname or -100xxxxxxxxxx
              </p>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="create-active">Active Status</Label>
              <Switch
                id="create-active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Type"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT DIALOG */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Scholarship Type</DialogTitle>
            <DialogDescription>
              Update type details and Telegram routing settings.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Type Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={formData.type_name}
                onChange={(e) => setFormData({ ...formData, type_name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea
                id="edit-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-telegram">Telegram Channel ID</Label>
              <div className="relative">
                <Send className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="edit-telegram"
                  className="pl-10"
                  value={formData.telegram_channel_id}
                  onChange={(e) => setFormData({ ...formData, telegram_channel_id: e.target.value })}
                  placeholder="@your_channel_username"
                />
              </div>
              <p className="text-[10px] text-slate-500 italic">
                Format: @channelname or -100xxxxxxxxxx
              </p>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-active">Active Status</Label>
              <Switch
                id="edit-active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DELETE DIALOG */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Scholarship Type</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedType?.type_name}</strong>?
              Scholarships assigned to this type may need to be updated. This action is permanent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Type"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
