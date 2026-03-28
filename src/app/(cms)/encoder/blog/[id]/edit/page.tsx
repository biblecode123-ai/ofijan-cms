"use client";

import React, { useEffect, useState } from "react";
import { BlogEditor } from "@/components/admin/blog-editor";
import { blogApi, type Post } from "@/lib/api";
import { toast } from "sonner";
import { useParams } from "next/navigation";

export default function EncoderBlogEditPage() {
  const params = useParams();
  const id = params.id as string;
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        setLoading(true);
        const data = await blogApi.getAdminPostById(parseInt(id));
        setPost(data);
      } catch (error) {
        console.error("Failed to fetch post:", error);
        toast.error("Failed to load blog post");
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
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center text-center">
        <h2 className="text-2xl font-bold">Post not found</h2>
        <p className="text-muted-foreground mt-2">The blog post you are trying to edit does not exist.</p>
      </div>
    );
  }

  return <BlogEditor post={post} isEditing={true} />;
}
