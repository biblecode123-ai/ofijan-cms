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
import { toast } from "sonner";
import { Plus, Edit, Trash2, Send } from "lucide-react";
import { blogApi, PostCategory } from "@/lib/api";

export default function BlogCategoriesPage() {
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Selected category state
  const [selectedCategory, setSelectedCategory] = useState<PostCategory | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    telegram_channel_id: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const data = await blogApi.getCategories();
      // Handle Laravel pagination if necessary
      const cats = Array.isArray(data) ? data : (data as any)?.data || [];
      setCategories(cats);
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      toast.error("Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("Category name is required");
        return;
      }
      setIsSubmitting(true);
      await blogApi.createCategory({
        name: formData.name,
        telegram_channel_id: formData.telegram_channel_id,
      });
      toast.success("Category created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchCategories();
    } catch (error: any) {
      toast.error(error.message || "Failed to create category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedCategory) return;
    try {
      if (!formData.name.trim()) {
        toast.error("Category name is required");
        return;
      }
      setIsSubmitting(true);
      await blogApi.updateCategory(selectedCategory.id, {
        name: formData.name,
        telegram_channel_id: formData.telegram_channel_id,
      });
      toast.success("Category updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchCategories();
    } catch (error: any) {
      toast.error(error.message || "Failed to update category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCategory) return;
    try {
      setIsSubmitting(true);
      await blogApi.deleteCategory(selectedCategory.id);
      toast.success("Category deleted successfully");
      setIsDeleteOpen(false);
      fetchCategories();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", telegram_channel_id: "" });
    setSelectedCategory(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (category: PostCategory) => {
    setSelectedCategory(category);
    setFormData({
      name: category.name,
      telegram_channel_id: category.telegram_channel_id || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (category: PostCategory) => {
    setSelectedCategory(category);
    setIsDeleteOpen(true);
  };

  const columns: Column<PostCategory>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "Category Name",
      render: (item) => <span className="font-medium text-slate-900">{item.name}</span>
    },
    {
      key: "slug",
      header: "Slug",
      render: (item) => <span className="text-slate-500 text-sm italic">{item.slug}</span>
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
        title="Blog Categories"
        description="Manage categories for your blog posts and configure their Telegram broadcast channels."
        data={categories}
        columns={columns}
        actions={actions}
        loading={loading}
        onAdd={openCreateDialog}
        addLabel="Create Category"
        emptyMessage="No categories found. Create one to get started."
      />

      {/* CREATE DIALOG */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Blog Category</DialogTitle>
            <DialogDescription>
              Add a new category for grouping stories and news.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Science, Health, Career"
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT DIALOG */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Blog Category</DialogTitle>
            <DialogDescription>
              Update category details and Telegram routing.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
            <DialogTitle className="text-destructive">Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedCategory?.name}</strong>?
              Posts in this category will become uncategorized. This action is permanent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
