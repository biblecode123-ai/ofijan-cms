"use client";

import React, { useEffect, useState } from "react";
import { blogApi, type Post } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export default function AdminBlogPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchPosts = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);

      const response = await blogApi.getAdminPosts(page, pagination.limit, search);
      
      if (response && response.data) {
        // Handle Laravel pagination object
        const paginationData = response;
        setPosts(paginationData.data);
        setPagination({
          page: paginationData.current_page,
          limit: paginationData.per_page,
          total: paginationData.total,
          totalPages: paginationData.last_page,
        });
      } else {
        // Fallback for unexpected data format
        setPosts([]);
        setPagination(prev => ({ ...prev, total: 0, totalPages: 0 }));
      }
    } catch (err: any) {
      console.error("Failed to fetch posts:", err);
      setError(err?.message || "Failed to load blog posts. Please try again.");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchPosts(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchPosts(page, searchQuery);
  };

  const handleDelete = async (post: Post) => {
    if (!confirm(`Are you sure you want to delete "${post.title}"?`)) return;

    try {
      await blogApi.deletePost(post.id);
      toast.success("Post deleted successfully");
      fetchPosts(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete post");
    }
  };

  const columns: Column<Post>[] = [
    {
      key: "id",
      header: "ID",
      render: (p) => <span className="text-slate-500">#{p.id}</span>,
    },
    {
      key: "title",
      header: "Title",
      render: (p) => (
        <div className="font-medium text-slate-900">{p.title}</div>
      ),
    },
    {
      key: "slug",
      header: "Slug",
      render: (p) => (
        <span className="text-slate-500 text-sm">{p.slug}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge className={p.status === "published" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}>
          {p.status}
        </Badge>
      ),
    },
    {
      key: "published_at",
      header: "Published",
      render: (p) => (
        <div className="text-slate-600">
          {p.published_at ? new Date(p.published_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (p) => (
        <div className="text-slate-600">
          {p.created_at ? new Date(p.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Blog Posts"
      description="Manage blog content"
      columns={columns}
      data={posts}
      loading={loading}
      error={error}
      pagination={pagination}
      onPageChange={handlePageChange}
      onSearch={handleSearch}
      searchPlaceholder="Search posts..."
      onAdd={() => router.push("/admin/blog/create")}
      addLabel="Create Post"
      onEdit={(p) => router.push(`/admin/blog/${p.id}/edit`)}
      onDelete={handleDelete}
      emptyMessage="No blog posts found"
    />
  );
}
