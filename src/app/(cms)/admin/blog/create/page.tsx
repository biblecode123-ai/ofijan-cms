"use client";

import React from "react";
import { BlogEditor } from "@/components/admin/blog-editor";

export default function AdminBlogCreatePage() {
  return <BlogEditor isEditing={false} />;
}
