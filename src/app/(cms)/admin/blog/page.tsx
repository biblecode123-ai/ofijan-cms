"use client";

import React, { useEffect, useState } from "react";
import { blogApi, type Post } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { aiService } from "@/lib/ai-service";
import { Loader2, Sparkles, RefreshCw } from "lucide-react";

// AI Blog Actions Component
function AIBlogActions({ post }: { post: Post }) {
  const [isImproving, setIsImproving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleImproveContent = async () => {
    if (!post.content) return;
    
    setIsImproving(true);
    try {
      const response = await aiService.enhanceContent(
        post.content.replace(/<[^>]*>/g, ''), // Remove HTML tags
        'blog',
        {
          type: 'blog',
          userRole: 'admin',
          subject: 'general'
        }
      );
      
      if (response.success) {
        toast.success("Content improvement suggestion ready!");
        console.log("AI Blog Improvement:", response.content);
      } else {
        toast.error(response.error || "Failed to improve content");
      }
    } catch (error) {
      toast.error("AI enhancement failed");
    } finally {
      setIsImproving(false);
    }
  };

  const handleGenerateIdeas = async () => {
    if (!post.title) return;
    
    setIsGenerating(true);
    try {
      const response = await aiService.generateSimilarQuestions(
        post.title,
        3,
        {
          type: 'blog',
          userRole: 'admin',
          subject: 'general'
        }
      );
      
      if (response.success) {
        toast.success("Blog post ideas generated!");
        console.log("Generated Ideas:", response.data);
      } else {
        toast.error(response.error || "Failed to generate ideas");
      }
    } catch (error) {
      toast.error("Idea generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex gap-1">
      <Button
        variant="outline"
        size="sm"
        onClick={handleImproveContent}
        disabled={isImproving || isGenerating || !post.content}
        className="h-8 px-2"
        title="Improve content with AI"
      >
        {isImproving ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Sparkles className="h-3 w-3" />
        )}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleGenerateIdeas}
        disabled={isImproving || isGenerating || !post.title}
        className="h-8 px-2"
        title="Generate similar post ideas"
      >
        {isGenerating ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <RefreshCw className="h-3 w-3" />
        )}
      </Button>
    </div>
  );
}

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
      console.log('[Blog] Admin API response:', response);
      
      if (response && response.data && response.data.data) {
        // Handle Laravel pagination object nested in { success: true, data: { data: [...], current_page: 1, ... } }
        const paginationData = response.data;
        setPosts(paginationData.data);
        setPagination({
          page: paginationData.current_page,
          limit: paginationData.per_page,
          total: paginationData.total,
          totalPages: paginationData.last_page,
        });
      } else if (response && response.data) {
        // Fallback for simple { success: true, data: [...] }
        setPosts(Array.isArray(response.data) ? response.data : []);
        setPagination(prev => ({ ...prev, total: 0, totalPages: 0 }));
      } else {
        // Fallback for direct array or other formats
        setPosts(Array.isArray(response) ? response : []);
        setPagination(prev => ({ ...prev, total: 0, totalPages: 0 }));
      }
    } catch (err: any) {
      console.error("[Blog] Failed to fetch posts:", err);
      setError(err?.message || "Failed to load blog posts. The server might be unreachable (502).");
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
        <button 
          onClick={() => router.push(`/admin/blog/${p.id}`)}
          className="font-medium text-slate-900 hover:text-primary transition-colors text-left"
        >
          {p.title}
        </button>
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
    {
      key: "ai_actions",
      header: "AI Actions",
      render: (p) => <AIBlogActions post={p} />,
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
      onView={(p) => router.push(`/admin/blog/${p.id}`)}
      onEdit={(p) => router.push(`/admin/blog/${p.id}/edit`)}
      onDelete={handleDelete}
      emptyMessage="No blog posts found"
    />
  );
}
