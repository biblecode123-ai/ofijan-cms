"use client";

import React, { useEffect, useState, useCallback } from "react";
import { blogApi, type Post, type PostCategory } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileText,
  BookOpen,
  Clock,
  CheckCircle,
  Tag,
  Heart,
  MessageCircle,
  Share2,
} from "lucide-react";

const STATUS_TABS = [
  { key: "all", label: "All Posts", icon: FileText, color: "text-slate-600" },
  { key: "published", label: "Published", icon: CheckCircle, color: "text-green-600" },
  { key: "draft", label: "Drafts", icon: Edit, color: "text-yellow-600" },
  { key: "scheduled", label: "Scheduled", icon: Clock, color: "text-blue-600" },
];

const STATUS_BADGE: Record<string, string> = {
  published: "bg-green-100 text-green-700 border-green-200",
  draft: "bg-yellow-100 text-yellow-700 border-yellow-200",
  scheduled: "bg-blue-100 text-blue-700 border-blue-200",
};

export default function AdminBlogPage() {
  const router = useRouter();

  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [activeStatus, setActiveStatus] = useState("all");
  const [activeCategoryId, setActiveCategoryId] = useState<string | number>("all");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 0,
  });

  // Fetch categories once on mount
  useEffect(() => {
    blogApi.getCategories().then((res: any) => {
      const cats: PostCategory[] = Array.isArray(res)
        ? res
        : res?.data
        ? Array.isArray(res.data)
          ? res.data
          : []
        : [];
      setCategories(cats);
    }).catch(() => {});
  }, []);

  const fetchPosts = useCallback(
    async (page = 1, search = "", status = activeStatus, categoryId: string | number = activeCategoryId) => {
      try {
        setLoading(true);
        setError(null);
        const response = await blogApi.getAdminPosts(page, pagination.limit, search, status, categoryId);
        if (response?.data?.data) {
          const pg = response.data;
          setPosts(pg.data);
          setPagination({ page: pg.current_page, limit: pg.per_page, total: pg.total, totalPages: pg.last_page });
        } else if (response?.data) {
          setPosts(Array.isArray(response.data) ? response.data : []);
          setPagination((p) => ({ ...p, total: 0, totalPages: 0 }));
        } else {
          setPosts([]);
        }
      } catch (err: any) {
        setError(err?.message || "Failed to load posts.");
        setPosts([]);
      } finally {
        setLoading(false);
      }
    },
    [activeStatus, activeCategoryId, pagination.limit]
  );

  // Refetch when status or category tab changes
  useEffect(() => {
    fetchPosts(1, searchQuery, activeStatus, activeCategoryId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStatus, activeCategoryId]);

  const handleSearch = () => {
    setSearchQuery(searchInput);
    fetchPosts(1, searchInput, activeStatus, activeCategoryId);
  };

  const handleStatusTab = (status: string) => {
    setActiveStatus(status);
    // fetchPosts triggered by useEffect above
  };

  const handleCategoryTab = (catId: string | number) => {
    setActiveCategoryId(catId);
    // fetchPosts triggered by useEffect above
  };

  const handleDelete = async (post: Post) => {
    if (!confirm(`Delete "${post.title}"?`)) return;
    try {
      await blogApi.deletePost(post.id);
      toast.success("Post deleted");
      fetchPosts(pagination.page, searchQuery, activeStatus, activeCategoryId);
    } catch {
      toast.error("Failed to delete post");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Blog Posts</h1>
          <p className="text-slate-500 mt-1">Manage all your blog content</p>
        </div>
        <Button onClick={() => router.push("/admin/blog/create")}>
          <Plus className="h-4 w-4 mr-2" />
          Create Post
        </Button>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-0">
        {STATUS_TABS.map(({ key, label, icon: Icon, color }) => (
          <button
            key={key}
            onClick={() => handleStatusTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeStatus === key
                ? "border-primary text-primary"
                : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
            }`}
          >
            <Icon className={`h-4 w-4 ${activeStatus === key ? "text-primary" : color}`} />
            {label}
          </button>
        ))}
      </div>

      {/* Category Tabs */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleCategoryTab("all")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
              activeCategoryId === "all"
                ? "bg-primary text-white border-primary"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            <BookOpen className="h-3 w-3" />
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryTab(cat.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                activeCategoryId === cat.id
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
              }`}
            >
              <Tag className="h-3 w-3" />
              {safeRender(cat.name)}
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Search posts..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-10"
          />
        </div>
        <Button onClick={handleSearch} variant="outline">Search</Button>
      </div>

      {/* Table */}
      <Card className="shadow-sm border-slate-200/60">
        {loading ? (
          <CardContent className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-slate-500">Loading posts...</p>
            </div>
          </CardContent>
        ) : error ? (
          <CardContent className="flex h-64 items-center justify-center">
            <p className="text-red-500">{error}</p>
          </CardContent>
        ) : posts.length === 0 ? (
          <CardContent className="flex h-64 items-center justify-center">
            <div className="text-center">
              <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
              <p className="text-slate-500">No posts found</p>
            </div>
          </CardContent>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50">
                    <TableHead className="font-semibold text-slate-700 w-12">ID</TableHead>
                    <TableHead className="font-semibold text-slate-700">Title</TableHead>
                    <TableHead className="font-semibold text-slate-700">Category</TableHead>
                    <TableHead className="font-semibold text-slate-700">Status</TableHead>
                    <TableHead className="font-semibold text-slate-700 w-20">Engagement</TableHead>
                    <TableHead className="font-semibold text-slate-700">Published</TableHead>
                    <TableHead className="font-semibold text-slate-700">Created</TableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {posts.map((post) => (
                    <TableRow key={post.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="text-slate-400 text-sm">#{post.id}</TableCell>
                      <TableCell>
                        <button
                          onClick={() => router.push(`/admin/blog/${post.id}`)}
                          className="font-medium text-slate-900 hover:text-primary transition-colors text-left"
                        >
                          {safeRender(post.title)}
                        </button>
                        {post.is_featured && (
                          <Badge className="ml-2 text-[10px] bg-amber-100 text-amber-700 border-amber-200">
                            Featured
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {post.categories && post.categories.length > 0 ? (
                            post.categories.map((cat) => (
                              <Badge key={cat.id} variant="outline" className="text-xs">
                                {safeRender(cat.name)}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`capitalize border ${STATUS_BADGE[post.status] ?? "bg-slate-100 text-slate-700"}`}>
                          {post.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3 text-xs">
                          <div className="flex items-center gap-1 text-slate-600">
                            <Heart className="h-3.5 w-3.5 text-red-400" />
                            <span className="font-medium">{safeRender(post.likes_count || 0)}</span>
                          </div>
                          <div className="flex items-center gap-1 text-slate-600">
                            <MessageCircle className="h-3.5 w-3.5 text-blue-400" />
                            <span className="font-medium">{safeRender(post.comments_count || 0)}</span>
                          </div>
                          <div className="flex items-center gap-1 text-slate-600">
                            <Share2 className="h-3.5 w-3.5 text-green-400" />
                            <span className="font-medium">{safeRender(post.shares_count || 0)}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm">
                        {post.published_at ? new Date(post.published_at).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm">
                        {post.created_at ? new Date(post.created_at).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/admin/blog/${post.id}`)}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.push(`/admin/blog/${post.id}/edit`)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDelete(post)} className="text-red-600">
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200">
                <p className="text-sm text-slate-500">
                  Showing {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} posts
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchPosts(pagination.page - 1, searchQuery)}
                    disabled={pagination.page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm text-slate-600">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchPosts(pagination.page + 1, searchQuery)}
                    disabled={pagination.page >= pagination.totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
