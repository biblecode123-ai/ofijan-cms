"use client";

import React, { useEffect, useState } from "react";
import { blogApi, type Post } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export default function EncoderBlogPage() {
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
      
      const result = await blogApi.getAll();
      const data = Array.isArray(result) ? result : (result as any)?.data || [];
      
      let filteredData = data as Post[];
      if (search) {
        filteredData = (data as Post[]).filter(
          (p: Post) =>
            p.title.toLowerCase().includes(search.toLowerCase()) ||
            p.slug.toLowerCase().includes(search.toLowerCase())
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = Array.isArray(filteredData) 
        ? filteredData.slice((page - 1) * pagination.limit, page * pagination.limit)
        : [];

      setPosts(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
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
      toast.success("Post deleted");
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
      onAdd={() => router.push("/encoder/blog/create")}
      addLabel="Create Post"
      onEdit={(p) => router.push(`/encoder/blog/${p.id}/edit`)}
      onDelete={handleDelete}
      emptyMessage="No blog posts found"
    />
  );
}
