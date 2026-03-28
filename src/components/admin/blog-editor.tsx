"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Plus,
  Save,
  ArrowLeft,
  Image as ImageIcon,
  Globe,
  Eye,
  Search,
  Check,
  Sparkles,
  Link,
  Type,
  FileText,
  X,
  RefreshCw
} from "lucide-react";
import { blogApi, type ImageUploadResponse } from "@/lib/api";
import { PostCategory } from "@/lib/api";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { aiService } from "@/lib/ai-service";
import { AITextToolbar, useTextSelection } from "@/components/ai/ai-text-toolbar";

interface BlogEditorProps {
  post?: any;
  isEditing?: boolean;
}

export function BlogEditor({ post, isEditing = false }: BlogEditorProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const [aiInsights, setAiInsights] = useState<any>(null);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  
  // Text selection for AI toolbar
  const textSelection = useTextSelection();
  const [showToolbar, setShowToolbar] = useState(false);

  const [formData, setFormData] = useState<{
    title: string;
    slug: string;
    content: string;
    excerpt: string;
    featured_image: string;
    status: "draft" | "published" | "scheduled";
    is_featured: boolean;
    category_ids: number[];
    tag_ids: number[];
    seo_title: string;
    seo_description: string;
    seo_keywords: string;
    references: string;
    scheduled_publish_date: string;
    is_scheduled: boolean;
    metadata: any;
    additional_images: string[];
  }>({
    title: post?.title || "",
    slug: post?.slug || "",
    content: post?.content || "",
    excerpt: post?.excerpt || "",
    featured_image: post?.featured_image || "",
    status: post?.status || "draft",
    is_featured: post?.is_featured || false,
    category_ids: post?.categories?.map((c: any) => c.id) || [],
    tag_ids: post?.tags?.map((t: any) => t.id) || [],
    seo_title: post?.seo_title || "",
    seo_description: post?.seo_description || "",
    seo_keywords: post?.seo_keywords || "",
    references: post?.references || "",
    scheduled_publish_date: post?.scheduled_publish_date || "",
    is_scheduled: post?.is_scheduled || false,
    metadata: post?.metadata || {},
    additional_images: Array.isArray(post?.additional_images) 
      ? post.additional_images 
      : (typeof post?.additional_images === 'string' ? JSON.parse(post.additional_images) : []),
  });

  const [originalValues, setOriginalValues] = useState<{
    title: string;
    content: string;
    excerpt: string;
    seo_title: string;
    seo_description: string;
  }>({
    title: '',
    content: '',
    excerpt: '',
    seo_title: '',
    seo_description: '',
  });

  const [previewMode, setPreviewMode] = useState(false);


  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catsResult, tgsResult] = await Promise.all([
          blogApi.getCategories(),
          blogApi.getTags()
        ]);

        // Handle paginated responses from Laravel
        const cats = Array.isArray(catsResult) ? catsResult : (catsResult as any)?.data || [];
        const tgs = Array.isArray(tgsResult) ? tgsResult : (tgsResult as any)?.data || [];

        setCategories(cats);
        setTags(tgs);
      } catch (error) {
        console.error("Failed to fetch metadata:", error);
      }
    };
    fetchData();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Auto-generate slug from title if not manually edited
    if (name === "title" && !isEditing) {
      setFormData(prev => ({
        ...prev,
        slug: value.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '')
      }));
    }
  };

  const handleStatusChange = (value: string) => {
    setFormData(prev => ({ ...prev, status: value as any }));
  };

  const handleToggleFeature = (checked: boolean) => {
    setFormData(prev => ({ ...prev, is_featured: checked }));
  };

  const handleCategoryToggle = (id: number) => {
    setFormData(prev => {
      const ids = prev.category_ids.includes(id)
        ? prev.category_ids.filter((i: number): boolean => i !== id)
        : [...prev.category_ids, id];
      
      // Reset job metadata if Jobs category is removed
      const isJob = categories.find(c => c.id === id)?.name.toLowerCase() === 'jobs';
      if (isJob && prev.category_ids.includes(id)) {
        return { ...prev, category_ids: ids, metadata: {} };
      }
      
      return { ...prev, category_ids: ids };
    });
  };

  const handleMetadataChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      metadata: { ...prev.metadata, [name]: value }
    }));
  };

  const isJobCategory = () => {
    return formData.category_ids.some(id => {
      const cat = categories.find(c => c.id === id);
      return cat?.name.toLowerCase() === 'jobs';
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      if (isEditing && post) {
        await blogApi.updatePost(post.id, formData as any);
        toast.success("Post updated successfully");
      } else {
        await blogApi.createPost(formData as any);
        toast.success("Post created successfully");
      }
      router.back();
    } catch (error: any) {
      console.error("Failed to save post:", error);
      toast.error(error?.message || "Failed to save post");
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    try {
      setUploadingImage(true);
      const result: ImageUploadResponse = await blogApi.uploadImage(file);

      const imageUrl = result.url || result.path || URL.createObjectURL(file);
      setFormData(prev => ({ ...prev, featured_image: imageUrl }));
      toast.success('Image uploaded successfully');
    } catch (error: any) {
      console.error('Image upload failed:', error);
      const fallbackUrl = URL.createObjectURL(file);
      setFormData(prev => ({ ...prev, featured_image: fallbackUrl }));
      toast.warning('Server upload failed. Using local preview.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAdditionalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      setUploadingImage(true);
      const newImages = [...(formData.additional_images || [])];
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;
        
        try {
          const result = await blogApi.uploadImage(file);
          const imageUrl = result.url || result.path;
          if (imageUrl) {
            newImages.push(imageUrl);
          }
        } catch (err) {
          console.error(`Failed to upload image ${file.name}`);
          newImages.push(URL.createObjectURL(file));
        }
      }
      
      setFormData(prev => ({ ...prev, additional_images: newImages }));
      toast.success(`${files.length} images processed`);
    } finally {
      setUploadingImage(false);
    }
  };

  const removeAdditionalImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      additional_images: prev.additional_images.filter((_: any, i: number) => i !== index)
    }));
  };

  const handleEnhanceContent = async () => {
    if (!formData.content) {
      toast.error("Please enter some content first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, content: formData.content }));

      const response = await aiService.enhanceContent(formData.content, 'blog');
      if (response.success) {
        setFormData(prev => ({ ...prev, content: response.content }));
        toast.success("Content enhanced! Click Revert to undo.");
      } else {
        toast.error(response.error || "AI enhancement failed");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during AI enhancement");
    } finally {
      setAiLoading(false);
    }
  };

  const handleOptimizeTitle = async () => {
    if (!formData.title) {
      toast.error("Please enter a title first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, title: formData.title }));

      const response = await aiService.optimizeHeadline(formData.title);
      if (response.success && response.options && response.options.length > 0) {
        const bestOption = response.options[0];
        setFormData(prev => ({ ...prev, title: bestOption.headline }));
        toast.success(`Title optimized! Score: ${bestOption.score}/100 - Click Revert to undo`);
      } else {
        toast.error(response.error || "Title optimization failed");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during title optimization");
    } finally {
      setAiLoading(false);
    }
  };

  const handleFixGrammar = async () => {
    if (!formData.content) {
      toast.error("Please enter some content first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, content: formData.content }));

      const response = await aiService.fixGrammar(formData.content);
      if (response.success) {
        setFormData(prev => ({ ...prev, content: response.content }));
        toast.success("Grammar corrected! Click Revert to undo.");
      } else {
        toast.error(response.error || "Grammar correction failed");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during grammar correction");
    } finally {
      setAiLoading(false);
    }
  };

  const handleValidateContent = async () => {
    if (!formData.title || !formData.content) {
      toast.error("Please enter title and content first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, content: formData.content }));

      const response = await aiService.validateContent(formData.title, formData.content);
      if (response.success) {
        toast.success(`Validation complete! Originality: ${response.scores?.originality || 'N/A'}/100`);
      } else {
        toast.error(response.error || "Validation failed");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during validation");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateSEO = async () => {
    if (!formData.title) {
      toast.error("Please enter a title first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, seo_title: formData.seo_title }));

      // Generate SEO title based on the main title
      const seoTitle = formData.title.length > 60
        ? formData.title.substring(0, 57) + "..."
        : formData.title + " | Your Site Name";

      setFormData(prev => ({ ...prev, seo_title: seoTitle }));
      toast.success("SEO title generated!");
    } catch (error) {
      toast.error("Failed to generate SEO title");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateSEODescription = async () => {
    if (!formData.content) {
      toast.error("Please enter some content first");
      return;
    }

    try {
      setAiLoading(true);
      // Save original before making changes
      setOriginalValues(prev => ({ ...prev, seo_description: formData.seo_description }));

      // Extract first 160 characters from content as description
      const plainText = formData.content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
      const description = plainText.length > 160
        ? plainText.substring(0, 157) + "..."
        : plainText;

      setFormData(prev => ({ ...prev, seo_description: description }));
      toast.success("SEO description generated!");
    } catch (error) {
      toast.error("Failed to generate SEO description");
    } finally {
      setAiLoading(false);
    }
  };

  if (previewMode) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border sticky top-0 z-10">
          <Badge variant="outline" className="px-3 py-1">Preview Mode</Badge>
          <Button variant="outline" size="sm" onClick={() => setPreviewMode(false)} className="gap-2">
            <X className="h-4 w-4" />
            Close Preview
          </Button>
        </div>

        <article className="prose prose-slate lg:prose-xl max-w-none bg-white p-8 rounded-2xl shadow-sm border">
          {formData.featured_image && (
            <img src={formData.featured_image} alt="Featured" className="w-full h-64 object-cover rounded-xl mb-8" />
          )}
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 mb-4">{formData.title || "Untitled Post"}</h1>
          <div className="flex gap-2 mb-8">
            {formData.category_ids.map((id: number): JSX.Element => {
              const cat = categories.find(c => c.id === id);
              return cat ? <Badge key={id} variant="secondary">{cat.name}</Badge> : <></>;
            })}
          </div>
          <p className="text-xl text-slate-500 italic mb-10 leading-relaxed border-l-4 border-primary pl-4">
            {formData.excerpt || "No excerpt provided."}
          </p>
          <div className="whitespace-pre-wrap text-slate-700 leading-loose ql-editor" dangerouslySetInnerHTML={{ __html: formData.content || "No content written yet..." }} />

          {formData.references && (
            <div className="mt-12 pt-8 border-t border-slate-100">
              <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Link className="h-5 w-5 text-primary" />
                References
              </h3>
              <div className="text-slate-600 italic whitespace-pre-wrap">
                {formData.references}
              </div>
            </div>
          )}
        </article>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" type="button" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isEditing ? "Edit Blog Post" : "Create New Post"}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Draft your story and prepare it for publication.
            </p>
          </div>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="outline" type="button" onClick={() => setPreviewMode(true)} className="gap-2 flex-1 sm:flex-none">
            <Eye className="h-4 w-4" />
            Preview
          </Button>
          <Button type="submit" disabled={loading} className="gap-2 flex-1 sm:flex-none bg-primary hover:bg-primary/90">
            <Save className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {isEditing ? "Update Post" : "Publish Post"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-slate-200/60 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-primary" />
                <CardTitle className="text-lg">Title & Editor</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="title" className="text-slate-700 font-semibold">Post Title</Label>
                  <div className="flex gap-2 items-center">
                    {originalValues.title && originalValues.title !== formData.title && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, title: originalValues.title || '' }));
                          toast.info("Title reverted to original");
                        }}
                        className="text-red-500 hover:text-red-700 h-7 px-2"
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Revert
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleOptimizeTitle}
                      disabled={aiLoading || !formData.title}
                      className="gap-2 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-8"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${aiLoading ? 'animate-pulse' : ''}`} />
                      {aiLoading ? "AI Working..." : "AI Assist"}
                    </Button>
                  </div>
                </div>
                <Input
                  id="title"
                  name="title"
                  placeholder="Enter a catchy title..."
                  value={formData.title}
                  onChange={handleChange}
                  required
                  className="text-lg font-medium py-6 border-slate-200 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Label htmlFor="content" className="text-slate-700 font-semibold">Content</Label>
                  <div className="flex gap-2 items-center">
                    {originalValues.content && originalValues.content !== formData.content && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, content: originalValues.content || '' }));
                          toast.info("Content reverted to original");
                        }}
                        className="text-red-500 hover:text-red-700 h-7 px-2"
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Revert
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleFixGrammar}
                      disabled={aiLoading || !formData.content}
                      className="gap-1 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-8"
                      title="Fix Grammar & Spelling"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Grammar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleValidateContent}
                      disabled={aiLoading || !formData.title || !formData.content}
                      className="gap-1 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-8"
                      title="Validate Originality & Value"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Validate
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleEnhanceContent}
                      disabled={aiLoading || !formData.content}
                      className="gap-1 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-8"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${aiLoading ? 'animate-pulse' : ''}`} />
                      {aiLoading ? "Enhancing..." : "Enhance"}
                    </Button>
                  </div>
                </div>
                <RichTextEditor
                  value={formData.content}
                  onChange={(val) => setFormData(prev => ({ ...prev, content: val }))}
                  placeholder="Start writing your story with rich formatting and math..."
                />
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <Link className="h-4 w-4 text-primary" />
                  <Label htmlFor="references" className="text-slate-700 font-semibold">References & Citations</Label>
                </div>
                <Textarea
                  id="references"
                  name="references"
                  placeholder="Add links, sources, or citations used in this post..."
                  value={formData.references}
                  onChange={handleChange}
                  className="min-h-[100px] border-slate-200 focus:ring-primary/20 resize-none p-4 italic"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/60 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-600" />
                <CardTitle className="text-lg">SEO & Meta</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="seo_title" className="text-slate-700">SEO Title (Optional)</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateSEO}
                    disabled={aiLoading || !formData.title}
                    className="gap-1 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-7 text-xs"
                  >
                    <Sparkles className="h-3 w-3" />
                    AI SEO
                  </Button>
                </div>
                <Input
                  id="seo_title"
                  name="seo_title"
                  placeholder="Optimized title for search engines"
                  value={formData.seo_title}
                  onChange={handleChange}
                  className="border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="seo_description" className="text-slate-700">Meta Description</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateSEODescription}
                    disabled={aiLoading || !formData.content}
                    className="gap-1 bg-[hsl(var(--tade-color))] text-white border-0 hover:bg-[hsl(var(--tade-color-hover))] h-7 text-xs"
                  >
                    <Sparkles className="h-3 w-3" />
                    AI SEO
                  </Button>
                </div>
                <Textarea
                  id="seo_description"
                  name="seo_description"
                  placeholder="Brief summary for Google results (150-160 chars)"
                  value={formData.seo_description}
                  onChange={handleChange}
                  className="min-h-[80px] border-slate-200"
                />
              </div>
            </CardContent>
          </Card>

          {isJobCategory() && (
            <Card className="border-slate-200/60 shadow-sm overflow-hidden mt-6">
              <CardHeader className="bg-[hsl(var(--tade-color))] text-white border-b pb-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <CardTitle className="text-lg">Job Details</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 pt-6 bg-slate-50/10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="location" className="text-slate-700 font-semibold">Job Location</Label>
                    <Input
                      id="location"
                      name="location"
                      placeholder="e.g. Remote, New York, US"
                      value={formData.metadata.location || ''}
                      onChange={handleMetadataChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="salary" className="text-slate-700 font-semibold">Salary / Compensation</Label>
                    <Input
                      id="salary"
                      name="salary"
                      placeholder="e.g. $5000/mo or Negotiable"
                      value={formData.metadata.salary || ''}
                      onChange={handleMetadataChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="department" className="text-slate-700 font-semibold">Department / Position</Label>
                    <Input
                      id="department"
                      name="department"
                      placeholder="e.g. Engineering, Sales"
                      value={formData.metadata.department || ''}
                      onChange={handleMetadataChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skills" className="text-slate-700 font-semibold">Skills Required</Label>
                    <Input
                      id="skills"
                      name="skills"
                      placeholder="e.g. React, Node.js, SQL"
                      value={formData.metadata.skills || ''}
                      onChange={handleMetadataChange}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                  <Globe className="h-4 w-4 text-blue-600" />
                  <p className="text-xs text-blue-700">
                    These details will be used for AI matching and Telegram notifications.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar Controls */}
        <div className="space-y-6">
          <Card className="border-slate-200/60 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Publishing Settings</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-2">
                <Label className="text-slate-700 font-semibold">Status</Label>
                <Select value={formData.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="w-full bg-slate-50 border-slate-200">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-yellow-400" />
                        Draft
                      </div>
                    </SelectItem>
                    <SelectItem value="published">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        Published
                      </div>
                    </SelectItem>
                    <SelectItem value="scheduled">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                        Scheduled
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-full">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-700">Featured Post</p>
                    <p className="text-[10px] text-slate-500">Show on homepage</p>
                  </div>
                </div>
                <Switch
                  checked={formData.is_featured}
                  onCheckedChange={handleToggleFeature}
                />
              </div>

              {/* Schedule Publication */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="bg-blue-100 p-2 rounded-full">
                    <Calendar className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-700">Schedule Publication</p>
                    <p className="text-[10px] text-slate-500">Publish at a later date</p>
                  </div>
                </div>
                <Switch
                  checked={formData.is_scheduled}
                  onCheckedChange={(checked) => {
                    setFormData(prev => ({
                      ...prev,
                      is_scheduled: checked,
                      status: checked ? 'scheduled' : (prev.status === 'scheduled' ? 'draft' : prev.status)
                    }));
                  }}
                />
              </div>

              {/* Schedule Date/Time Picker - shown when scheduling is enabled */}
              {formData.is_scheduled && (
                <div className="space-y-2">
                  <Label className="text-slate-700 text-sm font-medium">Publish Date & Time</Label>
                  <Input
                    type="datetime-local"
                    value={formData.scheduled_publish_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, scheduled_publish_date: e.target.value }))}
                    className="border-slate-200"
                  />
                  <p className="text-xs text-slate-500">
                    Post will be automatically published at this date and time
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200/60 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Media</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              <div className="space-y-2">
                <Label className="text-slate-700 font-semibold">Featured Image</Label>

                {/* Upload Button */}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2 border-dashed border-2"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? (
                    <>
                      <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-4 w-4" />
                      Upload Image
                    </>
                  )}
                </Button>





                {formData.featured_image && (
                  <div className="mt-4 rounded-xl overflow-hidden shadow-inner bg-slate-100 relative group aspect-video">
                    <img src={formData.featured_image} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Button
                        variant="destructive"
                        size="sm"
                        className="h-8 gap-2"
                        onClick={() => setFormData(p => ({ ...p, featured_image: '' }))}
                      >
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-4 border-t">
                <Label className="text-slate-700 font-semibold">Gallery Images</Label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleAdditionalImageUpload}
                  className="hidden"
                  id="additional-images"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2 border-dashed border-2"
                  onClick={() => document.getElementById('additional-images')?.click()}
                  disabled={uploadingImage}
                >
                  <Plus className="h-4 w-4" />
                  Add More Images
                </Button>

                <div className="grid grid-cols-2 gap-2 mt-2">
                  {formData.additional_images?.map((img: string, idx: number) => (
                    <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden bg-slate-100">
                      <img src={img} alt={`Gallery ${idx}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeAdditionalImage(idx)}
                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/60 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-500">Categories</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Badge
                    key={cat.id}
                    variant={formData.category_ids.includes(cat.id) ? "secondary" : "outline"}
                    className="cursor-pointer py-1.5 px-3 transition-all duration-200"
                    onClick={() => handleCategoryToggle(cat.id)}
                  >
                    {formData.category_ids.includes(cat.id) && <Check className="h-3 w-3 mr-1" />}
                    {cat.name}
                  </Badge>
                ))}

              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Text Selection Toolbar */}
      {showToolbar && textSelection && (
        <AITextToolbar
          selectedText={textSelection.text}
          position={textSelection.position}
          onClose={() => setShowToolbar(false)}
          context={{
            type: 'blog',
            userRole: 'encoder'
          }}
          onReplaceText={(original, enhanced) => {
            // Replace text in content
            const newContent = formData.content.replace(original, enhanced);
            setFormData(prev => ({ ...prev, content: newContent }));
            toast.success("Text enhanced with AI");
          }}
        />
      )}

      {/* AI Sidebar Toggle */}
      <Button
        onClick={() => setShowAISidebar(!showAISidebar)}
        className="fixed bottom-6 right-6 z-40 rounded-full w-14 h-14 shadow-lg bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 border-2 border-white"
        size="lg"
      >
        <Sparkles className="h-6 w-6 text-white" />
      </Button>

      {/* AI Sidebar */}
      {showAISidebar && (
        <Card className="fixed right-6 top-20 bottom-20 w-80 z-30 shadow-2xl border-0 bg-white">
          <CardHeader className="bg-gradient-to-r from-purple-600 to-blue-600 text-white">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">AI Writing Assistant</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAISidebar(false)}
                className="h-8 w-8 p-0 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-3">
              <Button
                onClick={handleEnhanceContent}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start"
                variant="outline"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Enhance Content
              </Button>
              
              <Button
                onClick={handleOptimizeTitle}
                disabled={aiLoading || !formData.title}
                className="w-full justify-start"
                variant="outline"
              >
                <Type className="h-4 w-4 mr-2" />
                Optimize Title
              </Button>
              
              <Button
                onClick={handleFixGrammar}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start"
                variant="outline"
              >
                <Check className="h-4 w-4 mr-2" />
                Fix Grammar
              </Button>
              
              <Button
                onClick={handleValidateContent}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start"
                variant="outline"
              >
                <FileText className="h-4 w-4 mr-2" />
                Validate Content
              </Button>
            </div>

            {aiInsights && (
              <div className="space-y-2 pt-4 border-t">
                <h4 className="font-medium text-sm">Content Insights</h4>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Originality:</span>
                    <span>{aiInsights.originality || 'N/A'}/100</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>Value:</span>
                    <span>{aiInsights.value || 'N/A'}/100</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>Engagement:</span>
                    <span>{aiInsights.engagement || 'N/A'}/100</span>
                  </div>
                </div>
              </div>
            )}

            {aiSuggestions.length > 0 && (
              <div className="space-y-2 pt-4 border-t">
                <h4 className="font-medium text-sm">AI Suggestions</h4>
                <div className="space-y-1">
                  {aiSuggestions.map((suggestion, index) => (
                    <div key={index} className="text-xs text-gray-600 p-2 bg-gray-50 rounded">
                      {suggestion}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </form>
  );
}
