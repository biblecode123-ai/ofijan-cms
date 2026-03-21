"use client";

import React, { useEffect, useState } from "react";
import { scholarshipApi, scholarshipTypeApi, type Scholarship, type ScholarshipType } from "@/lib/api";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";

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

  // Create scholarship dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newScholarship, setNewScholarship] = useState({
    scholarship_name: "",
    description: "",
    type_id: 0 as number,
    amount: 0,
    deadline: "",
    requirements: "",
    education_level: "",
  });

  const fetchScholarships = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await scholarshipApi.getAll();
      
      let filteredData = data;
      if (search) {
        filteredData = data.filter(
          (s) =>
            s.scholarship_name.toLowerCase().includes(search.toLowerCase()) ||
            s.id.toString().includes(search)
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setScholarships(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch scholarships:", err);
      setError(err?.message || "Failed to load scholarships. Please try again.");
      setScholarships([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchScholarshipTypes = async () => {
    try {
      const data = await scholarshipTypeApi.getAll();
      setScholarshipTypes(data);
    } catch (err) {
      console.error("Failed to fetch scholarship types:", err);
    }
  };

  useEffect(() => {
    fetchScholarships();
    fetchScholarshipTypes();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchScholarships(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchScholarships(page, searchQuery);
  };

  const handleActivate = async (scholarship: Scholarship) => {
    try {
      await scholarshipApi.activate(scholarship.id);
      toast.success("Scholarship activated");
      fetchScholarships(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to activate scholarship");
    }
  };

  const handleDeactivate = async (scholarship: Scholarship) => {
    try {
      await scholarshipApi.deactivate(scholarship.id);
      toast.success("Scholarship deactivated");
      fetchScholarships(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to deactivate scholarship");
    }
  };

  const handleDelete = async (scholarship: Scholarship) => {
    if (!confirm(`Are you sure you want to delete "${scholarship.scholarship_name}"?`)) return;
    
    try {
      await scholarshipApi.delete(scholarship.id);
      toast.success("Scholarship deleted successfully");
      fetchScholarships(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete scholarship");
    }
  };

  const handleCreateScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newScholarship.scholarship_name) {
      toast.error("Please enter a scholarship name");
      return;
    }
    
    if (!newScholarship.type_id) {
      toast.error("Please select a scholarship type");
      return;
    }
    
    if (!newScholarship.deadline) {
      toast.error("Please enter a deadline");
      return;
    }
    
    try {
      setIsCreating(true);
      await scholarshipApi.create(newScholarship);
      toast.success("Scholarship created successfully!");
      setIsCreateDialogOpen(false);
      setNewScholarship({
        scholarship_name: "",
        description: "",
        type_id: 0,
        amount: 0,
        deadline: "",
        requirements: "",
        education_level: "",
      });
      fetchScholarships(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create scholarship");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<Scholarship>[] = [
    {
      key: "id",
      header: "ID",
      render: (s) => <span className="text-slate-500">#{s.id}</span>,
    },
    {
      key: "scholarship_name",
      header: "Title",
      render: (s) => (
        <div className="font-medium text-slate-900">{s.scholarship_name}</div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (s) => (
        <span className="font-medium text-green-600">
          ${s.amount ? s.amount.toLocaleString() : '0'}
        </span>
      ),
    },
    {
      key: "deadline",
      header: "Deadline",
      render: (s) => (
        <div className="text-slate-600">
          {s.deadline ? new Date(s.deadline).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (s) => (
        <Badge className={s.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-700"}>
          {s.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (s) => (
        <div className="text-slate-600">
          {s.created_at ? new Date(s.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Scholarships"
        description="Manage scholarship opportunities"
        columns={columns}
        data={scholarships}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search scholarships..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Add Scholarship"
        onDelete={handleDelete}
        actions={[
          {
            label: "Activate",
            onClick: handleActivate,
          },
          {
            label: "Deactivate",
            onClick: handleDeactivate,
          },
        ]}
        emptyMessage="No scholarships found"
      />
      
      {/* Create Scholarship Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Add Scholarship
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Scholarship</DialogTitle>
            <DialogDescription>
              Add a new scholarship opportunity.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateScholarship}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="scholarship_name">Scholarship Name</Label>
                <Input
                  id="scholarship_name"
                  placeholder="Enter scholarship name"
                  value={newScholarship.scholarship_name}
                  onChange={(e) => setNewScholarship({ ...newScholarship, scholarship_name: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe the scholarship"
                  value={newScholarship.description}
                  onChange={(e) => setNewScholarship({ ...newScholarship, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="type_id">Type</Label>
                  <select
                    id="type_id"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={newScholarship.type_id}
                    onChange={(e) => setNewScholarship({ ...newScholarship, type_id: Number(e.target.value) })}
                    required
                  >
                    <option value={0}>Select type</option>
                    {scholarshipTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.type_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="amount">Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    placeholder="0"
                    value={newScholarship.amount}
                    onChange={(e) => setNewScholarship({ ...newScholarship, amount: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="deadline">Deadline</Label>
                  <Input
                    id="deadline"
                    type="date"
                    value={newScholarship.deadline}
                    onChange={(e) => setNewScholarship({ ...newScholarship, deadline: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="education_level">Education Level</Label>
                  <Input
                    id="education_level"
                    placeholder="University"
                    value={newScholarship.education_level}
                    onChange={(e) => setNewScholarship({ ...newScholarship, education_level: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="requirements">Requirements</Label>
                <Textarea
                  id="requirements"
                  placeholder="List the requirements"
                  value={newScholarship.requirements}
                  onChange={(e) => setNewScholarship({ ...newScholarship, requirements: e.target.value })}
                  rows={2}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Scholarship"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
