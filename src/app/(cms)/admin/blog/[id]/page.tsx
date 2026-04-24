"use client";
 
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { blogApi, Post } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Edit, Trash2, Eye, Calendar, User, Tag, Clock, FileText, Loader2, AlertCircle, ExternalLink, Layers, TagIcon } from "lucide-react";
import { toast } from "sonner";
import { SafeHTML } from "@/components/ui/safe-html";
 
export default function AdminBlogDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
 
  useEffect(() => {
    const fetchPost = async () => {
      try {
        setLoading(true);
        const data = await blogApi.getAdminPostById(parseInt(id));
        setPost(data);
      } catch (err: any) {
        console.error("Failed to fetch post:", err);
        setError(err.message || "Failed to load blog post details.");
        toast.error("Error loading blog post");
      } finally {
        setLoading(false);
      }
    };
 
    if (id) {
      fetchPost();
    }
  }, [id]);
 
  if (loading) {
    return (
      <div className="flex flex-col h-96 items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-slate-500 animate-pulse">Loading post details...</p>
      </div>
    );
  }
 
  if (error || !post) {
    return (
      <Card className="border-red-100 bg-red-50/30">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-red-900">Post Not Found</h3>
          <p className="text-red-700 mt-1 max-w-sm text-center">
            {error || "The requested blog post could not be retrieved from the server."}
          </p>
          <Button 
            variant="outline" 
            className="mt-6 border-red-200 hover:bg-red-50"
            onClick={() => router.push("/admin/blog")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Blog Management
          </Button>
        </CardContent>
      </Card>
    );
  }
 
  return (
    <div className="space-y-6 pb-20">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push("/admin/blog")}
            className="h-9 w-9 rounded-full hover:bg-slate-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Post Preview</h1>
            <p className="text-slate-500 text-sm">View details of your blog content</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="outline"
            onClick={() => window.open(`/blog/${post.slug || post.id}`, '_blank')}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Public View
          </Button>
          <Button 
            onClick={() => router.push(`/admin/blog/${post.id}/edit`)}
            className="bg-primary hover:bg-primary/90"
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit Post
          </Button>
        </div>
      </div>
 
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm border-slate-200 overflow-hidden">
            {post.featured_image && (
              <div className="w-full aspect-video bg-slate-100 relative overflow-hidden">
                <img 
                  src={post.featured_image.startsWith('http') ? post.featured_image : `/api/media/proxy?url=${encodeURIComponent(post.featured_image)}`}
                  alt={post.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            
            <CardHeader className="border-b border-slate-100 bg-white">
              <div className="flex items-center gap-2 mb-2">
                <Badge className={post.status === "published" ? "bg-green-100 text-green-700 hover:bg-green-100" : "bg-yellow-100 text-yellow-700 hover:bg-yellow-100"}>
                  {post.status.toUpperCase()}
                </Badge>
                {post.is_featured && (
                  <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">
                    FEATURED
                  </Badge>
                )}
              </div>
              <CardTitle className="text-3xl font-extrabold text-slate-900 leading-tight">
                {safeRender(post.title)}
              </CardTitle>
            </CardHeader>
            
            <CardContent className="pt-6">
              <div className="prose prose-slate max-w-none prose-headings:text-slate-900 prose-p:text-slate-700 prose-a:text-primary">
                {post.content ? (
                  <SafeHTML html={post.content} />
                ) : (
                  <p className="italic text-slate-400">No content available for this post.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
 
        {/* Sidebar Info Area */}
        <div className="space-y-6">
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-50 font-semibold text-slate-800">
              Post Information
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Dates</p>
                  <p className="text-sm text-slate-700 mt-1">
                    <span className="font-medium">Created:</span> {new Date(post.created_at).toLocaleDateString()}
                  </p>
                  {post.published_at && (
                    <p className="text-sm text-slate-700">
                      <span className="font-medium">Published:</span> {new Date(post.published_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
 
              <div className="flex items-start gap-3">
                <User className="h-5 w-5 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Author</p>
                  <p className="text-sm text-slate-700 mt-1 font-medium">
                    {safeRender(typeof post.author === 'object' ? post.author.name : post.author_id || "System Administrator")}
                  </p>
                </div>
              </div>
 
              <div className="flex items-start gap-3">
                <Layers className="h-5 w-5 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Categories</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {post.categories && post.categories.length > 0 ? (
                      post.categories.map((cat: any) => (
                        <Badge key={cat.id} variant="secondary" className="text-xs font-normal">
                          {safeRender(cat.name)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-slate-400 italic">No categories</span>
                    )}
                  </div>
                </div>
              </div>
 
              <div className="flex items-start gap-3">
                <TagIcon className="h-5 w-5 text-slate-400 mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Tags</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {post.tags && post.tags.length > 0 ? (
                      post.tags.map((tag: any) => (
                        <Badge key={tag.id} variant="outline" className="text-xs font-normal border-slate-200">
                          #{safeRender(tag.name)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-slate-400 italic">No tags</span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
 
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-50 font-semibold text-slate-800">
              SEO & Accessibility
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Slug</p>
                <div className="mt-1 bg-slate-50 p-2 rounded border border-slate-100 truncate text-xs text-slate-600 font-mono">
                  {safeRender(post.slug)}
                </div>
              </div>
              
              {post.excerpt && (
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Excerpt</p>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {safeRender(post.excerpt)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
