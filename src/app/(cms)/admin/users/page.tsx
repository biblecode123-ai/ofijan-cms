"use client";

import React, { useEffect, useState } from "react";
import { userApi, type User } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Plus, Loader2, Power, PowerOff } from "lucide-react";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  
  // Create user dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
    role: "encoder" as "admin" | "encoder",
  });

  const fetchUsers = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await userApi.getAll();
      
      let filteredData = data;
      if (search) {
        filteredData = data.filter(
          (user) =>
            user.name.toLowerCase().includes(search.toLowerCase()) ||
            user.email.toLowerCase().includes(search.toLowerCase())
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setUsers(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch users:", err);
      // Show more specific error message
      const errorMessage = err?.message || "Failed to load users. Please check your connection.";
      setError(errorMessage);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchUsers(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchUsers(page, searchQuery);
  };

  const handleDeleteUser = async (user: User) => {
    if (!confirm(`Are you sure you want to delete ${user.name}?`)) return;
    
    try {
      await userApi.delete(user.id);
      toast.success("User deleted successfully");
      fetchUsers(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete user");
    }
  };

  const handleToggleUserStatus = async (user: User) => {
    try {
      if (user.is_active) {
        await userApi.deactivate(user.id);
        toast.success("User deactivated successfully");
      } else {
        await userApi.activate(user.id);
        toast.success("User activated successfully");
      }
      fetchUsers(pagination.page, searchQuery);
    } catch (err) {
      toast.error(`Failed to ${user.is_active ? "deactivate" : "activate"} user`);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newUser.name || !newUser.email || !newUser.password) {
      toast.error("Please fill in all required fields");
      return;
    }
    
    if (newUser.password !== newUser.password_confirmation) {
      toast.error("Passwords do not match");
      return;
    }
    
    if (newUser.password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    
    try {
      setIsCreating(true);
      await userApi.create(newUser);
      toast.success("User created successfully!");
      setIsCreateDialogOpen(false);
      setNewUser({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
        role: "encoder",
      });
      fetchUsers(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Name",
      render: (user) => (
        <div className="font-medium text-slate-900">{user.name}</div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (user) => <div className="text-slate-600">{user.email}</div>,
    },
    {
      key: "role",
      header: "Role",
      render: (user) => (
        <Badge
          variant={
            user.role === "admin"
              ? "default"
              : user.role === "encoder"
              ? "secondary"
              : "outline"
          }
        >
          {user.role}
        </Badge>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (user) => (
        <Badge variant={user.is_active ? "default" : "secondary"}>
          {user.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (user) => (
        <div className="text-slate-600">
          {user.created_at ? new Date(user.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (user) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleToggleUserStatus(user)}
            title={user.is_active ? "Deactivate user" : "Activate user"}
          >
            {user.is_active ? (
              <PowerOff className="h-4 w-4 text-orange-500" />
            ) : (
              <Power className="h-4 w-4 text-green-500" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Users"
        description="Manage system users and their roles"
        columns={columns}
        data={users}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search users..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Create User"
        onDelete={handleDeleteUser}
        emptyMessage="No users found"
      />
      
      {/* Create User Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create User
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
            <DialogDescription>
              Create a new admin or encoder account. Students can register themselves through the public registration page.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="John Doe"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@example.com"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="role">Role</Label>
                <select
                  id="role"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as "admin" | "encoder" })}
                >
                  <option value="admin">Admin</option>
                  <option value="encoder">Encoder</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  required
                  minLength={8}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password_confirmation">Confirm Password</Label>
                <Input
                  id="password_confirmation"
                  type="password"
                  placeholder="Confirm password"
                  value={newUser.password_confirmation}
                  onChange={(e) => setNewUser({ ...newUser, password_confirmation: e.target.value })}
                  required
                  minLength={8}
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
                  "Create User"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
