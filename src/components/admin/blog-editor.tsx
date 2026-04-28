"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { SafeHTML } from "@/components/ui/safe-html";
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
  RefreshCw,
  ChevronRight,
  Upload,
  Tag,
  AlignLeft,
  Hash,
  Link2,
  BarChart2,
  Loader2,
} from "lucide-react";
import { blogApi, type ImageUploadResponse } from "@/lib/api";
import { PostCategory } from "@/lib/api";
import { useRouter } from "next/navigation";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { aiService } from "@/lib/ai-service";
import { AITextToolbar, useTextSelection } from "@/components/ai/ai-text-toolbar";
import { cn } from "@/lib/utils";

interface BlogEditorProps {
  post?: any;
  isEditing?: boolean;
}

export function BlogEditor({ post, isEditing = false }: BlogEditorProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const [aiInsights, setAiInsights] = useState<any>(null);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [featuredImageUploading, setFeaturedImageUploading] = useState(false);
  const [featuredImageDragOver, setFeaturedImageDragOver] = useState(false);
  const [wordCount, setWordCount] = useState(0);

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
    additional_images: Array<{
      url: string;
      caption: string;
      type: "image" | "video" | "document";
      order: number;
    }>;
  }>({
    title: post?.title || "",
    slug: post?.slug || "",
    content: post?.content || "",
    excerpt: post?.excerpt || "",
    featured_image: post?.featured_image || "",
    status: post?.status || "draft",
    is_featured: post?.is_featured || false,
    category_ids: post?.categories?.map((c: { id: number }) => c.id) || [],
    tag_ids: post?.tags?.map((t: { id: number }) => t.id) || [],
    seo_title: post?.seo_title || "",
    seo_description: post?.seo_description || "",
    seo_keywords: post?.seo_keywords || "",
    references: post?.references || "",
    scheduled_publish_date: post?.scheduled_publish_date || "",
    is_scheduled: post?.is_scheduled || false,
    metadata: post?.metadata || {},
    additional_images: Array.isArray(post?.media) 
      ? post.media.map((m: { media_url: string, caption?: string, media_type?: string, order?: number }) => ({
          url: m.media_url,
          caption: m.caption || "",
          type: m.media_type || "image",
          order: m.order || 0,
        }))
      : Array.isArray(post?.additional_images)
      ? post.additional_images.map((img: string | any, i: number) => ({
          url: typeof img === "string" ? img : img.url,
          caption: typeof img === "string" ? "" : (img.caption || ""),
          type: typeof img === "string" ? "image" : (img.type || "image"),
          order: typeof img === "string" ? i : (img.order || i),
        }))
      : (typeof post?.additional_images === 'string' ? JSON.parse(post.additional_images).map((img: string | any, i: number) => ({
          url: typeof img === "string" ? img : img.url,
          caption: typeof img === "string" ? "" : (img.caption || ""),
          type: typeof img === "string" ? "image" : (img.type || "image"),
          order: typeof img === "string" ? i : (img.order || i),
        })) : []),
  });

  // References list for dynamic UI
  const [referencesList, setReferencesList] = useState<string[]>(
    post?.references ? post.references.split('\n').filter(Boolean) : [""]
  );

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

        // Handle paginated responses from Laravel - ensure arrays
        const cats = Array.isArray(catsResult) ? catsResult : Array.isArray((catsResult as any)?.data) ? (catsResult as any).data : [];
        const tgs = Array.isArray(tgsResult) ? tgsResult : Array.isArray((tgsResult as any)?.data) ? (tgsResult as any).data : [];
        
        console.log('[BlogEditor] Categories result:', catsResult, 'Tags result:', tgsResult);
        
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
      // Only allow one category to be selected at a time
      const isSelected = prev.category_ids.includes(id);
      
      if (isSelected) {
        // Remove category (no category selected)
        return { 
          ...prev, 
          category_ids: [] 
        };
      } else {
        // Select only this category (replace any existing selection)
        return { 
          ...prev, 
          category_ids: [id] 
        };
      }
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

  const getSelectedCategoryName = () => {
    if (formData.category_ids.length === 0) return null;
    const selectedCategory = categories.find(c => c.id === formData.category_ids[0]);
    return selectedCategory?.name || null;
  };

  const handleReferenceChange = (index: number, value: string) => {
    const newList = [...referencesList];
    newList[index] = value;
    setReferencesList(newList);
  };

  const handleAddReference = () => {
    setReferencesList([...referencesList, ""]);
  };

  const handleRemoveReference = (index: number) => {
    const newList = [...referencesList];
    newList.splice(index, 1);
    setReferencesList(newList.length ? newList : [""]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.title.trim()) {
      toast.error("Title is required");
      return;
    }
    
    if (!formData.content.trim()) {
      toast.error("Content is required");
      return;
    }
    
    if (formData.category_ids.length === 0) {
      toast.error("Please select at least one category");
      return;
    }
    
    try {
      setLoading(true);
      
      // Clean and join references
      const finalReferences = referencesList.filter(ref => ref.trim() !== "").join("\n");
      
      // Format images array for API
      const images = formData.additional_images.map((img, index) => ({
        url: img.url,
        caption: img.caption,
        type: img.type,
        order: index,
      }));
      
      const submitData = { 
        ...formData, 
        references: finalReferences,
        images: images,
      };

      if (isEditing && post) {
        await blogApi.updatePost(post.id, submitData as any);
        toast.success("Post updated successfully");
      } else {
        await blogApi.createPost(submitData as any);
        toast.success("Post created successfully");
      }
      router.push('/admin/blog');
    } catch (error: any) {
      console.error('Blog submission error:', error);
      toast.error(error.message || "Failed to save post");
    } finally {
      setLoading(false);
    }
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
          <div className="whitespace-pre-wrap text-slate-700 leading-loose ql-editor">
            <SafeHTML html={formData.content || "No content written yet..."} />
          </div>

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
    <form onSubmit={handleSubmit} className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            type="button"
            onClick={() => router.back()}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <FileText className="h-3 w-3" />
              Content Management
              <ChevronRight className="h-3 w-3" />
              Blog
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              {isEditing ? "Edit Story" : "Draft New Story"}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            type="button" 
            onClick={() => setPreviewMode(true)} 
            className="rounded-2xl border-slate-200 dark:border-slate-800 font-bold"
          >
            <Eye className="h-4 w-4 mr-2" />
            Preview
          </Button>
          <Button 
            type="submit" 
            disabled={loading} 
            className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
          >
            {loading ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            {isEditing ? "Update Story" : "Publish Now"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                      <Type className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Story Editor</CardTitle>
                </div>
                <div className="flex gap-2">
                    {originalValues.title && originalValues.title !== formData.title && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFormData(prev => ({ ...prev, title: originalValues.title || '' }))}
                        className="text-red-500 hover:text-red-700 h-9 font-bold"
                      >
                        Revert
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleOptimizeTitle}
                      disabled={aiLoading || !formData.title}
                      className="rounded-xl bg-indigo-500 text-white border-none hover:bg-indigo-600 h-9 px-4 font-bold shadow-md shadow-indigo-500/20"
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-2" />
                      {aiLoading ? "Optimizing..." : "AI Headline"}
                    </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              {/* Title */}
              <div className="grid gap-3">
                <Label htmlFor="title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Title <span className="text-red-500">*</span></Label>
                <Input
                  id="title"
                  name="title"
                  placeholder="The future of education in..."
                  value={formData.title}
                  onChange={handleChange}
                  required
                  className="rounded-2xl h-16 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-2xl font-extrabold focus:ring-indigo-500 transition-all placeholder:text-slate-300"
                />
              </div>

              {/* Slug */}
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="slug" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                    <Hash className="h-3.5 w-3.5 text-indigo-400" /> URL Slug
                  </Label>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        const auto = formData.title.toLowerCase().replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-').replace(/^-+|-+$/g,'');
                        setFormData(prev => ({ ...prev, slug: auto }));
                      }}
                      className="text-xs text-indigo-500 hover:underline font-semibold"
                    >
                      Auto-generate
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm">/blog/</span>
                  <Input
                    id="slug"
                    name="slug"
                    placeholder="my-article-slug"
                    value={formData.slug}
                    onChange={handleChange}
                    className="rounded-2xl pl-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 font-mono text-sm"
                  />
                </div>
              </div>

              {/* Excerpt */}
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="excerpt" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                    <AlignLeft className="h-3.5 w-3.5 text-indigo-400" /> Excerpt
                  </Label>
                  <span className="text-xs text-slate-400">{formData.excerpt.length}/300 chars</span>
                </div>
                <Textarea
                  id="excerpt"
                  name="excerpt"
                  placeholder="A short, engaging summary of your story (shown in previews and SEO)..."
                  value={formData.excerpt}
                  onChange={handleChange}
                  maxLength={300}
                  rows={3}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 resize-none text-sm leading-relaxed"
                />
              </div>

              <div className="grid gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <Label htmlFor="content" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-indigo-400" /> Content <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 mr-1">{wordCount} words</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleFixGrammar}
                      disabled={aiLoading || !formData.content}
                      className="rounded-xl h-8 text-xs font-bold"
                    >
                      Grammar Fix
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleEnhanceContent}
                      disabled={aiLoading || !formData.content}
                      className="rounded-xl h-8 text-xs font-bold bg-indigo-50 dark:bg-indigo-900/10 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/20"
                    >
                      AI Enhance
                    </Button>
                  </div>
                </div>
                <div className="rounded-[2rem] overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner">
                  <RichTextEditor
                    value={formData.content}
                    onChange={(val) => {
                      setFormData(prev => ({ ...prev, content: val }));
                      const text = val.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                      setWordCount(text ? text.split(' ').filter(Boolean).length : 0);
                    }}
                    placeholder="Focus on your message..."
                  />
                </div>
              </div>

              <div className="space-y-4 pt-8 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500">
                      <Link className="h-5 w-5" />
                    </div>
                    <Label className="text-lg font-bold text-slate-800 dark:text-slate-200">References</Label>
                  </div>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleAddReference}
                    className="text-indigo-600 font-bold hover:bg-indigo-50"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Link
                  </Button>
                </div>
                
                <div className="grid gap-4">
                  {referencesList.map((ref, index) => (
                    <div key={index} className="flex items-center gap-3 animate-in fade-in slide-in-from-right-2 duration-300">
                      <Input
                        placeholder="https://source-domain.com/article"
                        value={ref}
                        onChange={(e) => handleReferenceChange(index, e.target.value)}
                        className="rounded-xl h-11 bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 italic"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveReference(index)}
                        className="text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 pt-8 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                    <Label className="text-lg font-bold text-slate-800 dark:text-slate-200">Additional Images</Label>
                  </div>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = 'image/*';
                      input.onchange = async (e) => {
                        const target = e.target as HTMLInputElement;
                        if (target.files && target.files[0]) {
                          try {
                            const file = target.files[0];
                            const response = await blogApi.uploadImage(file);
                            if (response.url) {
                              setFormData(prev => ({
                                ...prev,
                                additional_images: [...prev.additional_images, {
                                  url: response.url,
                                  caption: "",
                                  type: file.type.startsWith('video') ? "video" : "image",
                                  order: prev.additional_images.length,
                                }]
                              }));
                              toast.success('Image uploaded successfully');
                            }
                          } catch (error: any) {
                            console.error('[Blog] Image upload error:', error);
                            toast.error(error.message || 'Failed to upload image. Please check your backend /posts/upload-image endpoint.');
                          }
                        }
                      };
                      input.click();
                    }}
                    className="text-indigo-600 font-bold hover:bg-indigo-50"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Image
                  </Button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {formData.additional_images.map((img, index) => (
                    <div key={index} className="relative group animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                        <div className="relative">
                          <img
                            src={img.url}
                            alt={`Additional image ${index + 1}`}
                            className="w-full h-32 object-cover rounded-lg border border-slate-200"
                          />
                          <div className="absolute top-2 right-2 flex gap-1">
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={() => {
                                setFormData(prev => ({
                                  ...prev,
                                  additional_images: prev.additional_images.filter((_, i) => i !== index)
                                }));
                              }}
                              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="absolute top-2 left-2 flex gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => {
                                if (index > 0) {
                                  setFormData(prev => {
                                    const newImages = [...prev.additional_images];
                                    [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
                                    return { ...prev, additional_images: newImages };
                                  });
                                }
                              }}
                              disabled={index === 0}
                              className="h-8 w-8 bg-white/90 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <ChevronRight className="h-4 w-4 rotate-180" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => {
                                if (index < formData.additional_images.length - 1) {
                                  setFormData(prev => {
                                    const newImages = [...prev.additional_images];
                                    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];
                                    return { ...prev, additional_images: newImages };
                                  });
                                }
                              }}
                              disabled={index === formData.additional_images.length - 1}
                              className="h-8 w-8 bg-white/90 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Input
                            type="text"
                            placeholder="Image caption..."
                            value={img.caption}
                            onChange={(e) => {
                              setFormData(prev => {
                                const newImages = [...prev.additional_images];
                                newImages[index] = { ...newImages[index], caption: e.target.value };
                                return { ...prev, additional_images: newImages };
                              });
                            }}
                            className="text-sm"
                          />
                          <Select
                            value={img.type}
                            onValueChange={(value: "image" | "video" | "document") => {
                              setFormData(prev => {
                                const newImages = [...prev.additional_images];
                                newImages[index] = { ...newImages[index], type: value };
                                return { ...prev, additional_images: newImages };
                              });
                            }}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="image">Image</SelectItem>
                              <SelectItem value="video">Video</SelectItem>
                              <SelectItem value="document">Document</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  ))}
                  {formData.additional_images.length === 0 && (
                    <div className="col-span-1 md:col-span-2 text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">
                      <ImageIcon className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm text-slate-400">No additional images added</p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Controls */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <CardTitle className="text-sm font-extrabold uppercase tracking-[0.2em] text-indigo-500/80">Publication</CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="grid gap-3">
                <Label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Status</Label>
                <Select value={formData.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl">
                    <SelectItem value="draft" className="rounded-xl my-1">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-amber-400" />
                        Draft Mode
                      </div>
                    </SelectItem>
                    <SelectItem value="published" className="rounded-xl my-1 text-emerald-600">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        Live Now
                      </div>
                    </SelectItem>
                    <SelectItem value="scheduled" className="rounded-xl my-1 text-indigo-600">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                        Scheduled
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="p-6 rounded-3xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                        <Sparkles className="h-5 w-5 text-indigo-500" />
                        <span className="font-bold text-slate-800 dark:text-slate-200">Highlight</span>
                    </div>
                     <Switch
                      checked={formData.is_featured}
                      onCheckedChange={handleToggleFeature}
                    />
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                    Featured stories appear in the top section of the news feed for maximum visibility.
                </p>
              </div>

              {formData.status === 'scheduled' && (
                <div className="space-y-3 animate-in slide-in-from-top-4 duration-500">
                  <Label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Launch Time</Label>
                  <Input
                    type="datetime-local"
                    value={formData.scheduled_publish_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, scheduled_publish_date: e.target.value }))}
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 font-mono"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Featured Image Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <CardTitle className="text-sm font-extrabold uppercase tracking-[0.2em] text-indigo-500/80 flex items-center gap-2">
                <ImageIcon className="h-4 w-4" /> Featured Image
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              {/* Upload drop zone */}
              <div
                className={cn(
                  "relative border-2 border-dashed rounded-2xl transition-all cursor-pointer",
                  featuredImageDragOver
                    ? "border-indigo-500 bg-indigo-50/50"
                    : "border-slate-200 dark:border-slate-700 hover:border-indigo-300"
                )}
                onDragOver={(e) => { e.preventDefault(); setFeaturedImageDragOver(true); }}
                onDragLeave={() => setFeaturedImageDragOver(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setFeaturedImageDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (!file || !file.type.startsWith('image/')) return;
                  try {
                    setFeaturedImageUploading(true);
                    const res = await blogApi.uploadImage(file);
                    if (res.url) setFormData(prev => ({ ...prev, featured_image: res.url }));
                    toast.success('Featured image uploaded!');
                  } catch (err: any) {
                    toast.error(err.message || 'Upload failed');
                  } finally { setFeaturedImageUploading(false); }
                }}
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file'; input.accept = 'image/*';
                  input.onchange = async (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (!file) return;
                    try {
                      setFeaturedImageUploading(true);
                      const res = await blogApi.uploadImage(file);
                      if (res.url) setFormData(prev => ({ ...prev, featured_image: res.url }));
                      toast.success('Featured image uploaded!');
                    } catch (err: any) {
                      toast.error(err.message || 'Upload failed');
                    } finally { setFeaturedImageUploading(false); }
                  };
                  input.click();
                }}
              >
                {formData.featured_image ? (
                  <div className="relative">
                    <img src={formData.featured_image} alt="Featured" className="w-full h-36 object-cover rounded-2xl" />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setFormData(prev => ({ ...prev, featured_image: '' })); }}
                      className="absolute top-2 right-2 bg-white/90 rounded-full p-1 shadow hover:bg-red-50"
                    >
                      <X className="h-4 w-4 text-red-500" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 gap-2">
                    {featuredImageUploading
                      ? <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                      : <Upload className="h-8 w-8 text-slate-300" />}
                    <p className="text-xs text-slate-400 font-medium">
                      {featuredImageUploading ? 'Uploading...' : 'Drop image here or click to upload'}
                    </p>
                  </div>
                )}
              </div>
              {/* Or paste URL */}
              <div className="relative">
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Or paste image URL..."
                  value={formData.featured_image}
                  onChange={(e) => setFormData(prev => ({ ...prev, featured_image: e.target.value }))}
                  className="rounded-xl pl-9 text-sm bg-white/50 dark:bg-slate-950/50 border-slate-200"
                />
              </div>
            </CardContent>
          </Card>

          {/* Category Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <CardTitle className="text-sm font-extrabold uppercase tracking-[0.2em] text-indigo-500/80">
                Category <span className="text-red-500">*</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-wrap gap-2">
                {Array.isArray(categories) ? categories.map((cat) => (
                  <Badge
                    key={cat.id}
                    variant={formData.category_ids.includes(cat.id) ? "secondary" : "outline"}
                    className={cn(
                        "cursor-pointer py-2 px-4 rounded-xl transition-all border-slate-200 text-xs font-bold",
                        formData.category_ids.includes(cat.id)
                            ? "bg-indigo-500 text-white border-none shadow-lg shadow-indigo-500/20"
                            : "bg-white/50 hover:bg-slate-50"
                    )}
                    onClick={() => handleCategoryToggle(cat.id)}
                  >
                    {cat.name}
                  </Badge>
                )) : null}
              </div>
              {formData.category_ids.length === 0 && (
                <p className="text-xs text-red-500 mt-2">Please select at least one category</p>
              )}
            </CardContent>
          </Card>

          {/* Tags Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <CardTitle className="text-sm font-extrabold uppercase tracking-[0.2em] text-indigo-500/80 flex items-center gap-2">
                <Tag className="h-4 w-4" /> Tags
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.tag_ids.map(tagId => {
                    const tag = tags.find(t => t.id === tagId);
                    if (!tag) return null;
                    return (
                      <Badge
                        key={tagId}
                        variant="secondary"
                        className="bg-violet-500 text-white py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-md shadow-violet-500/20"
                      >
                        # {tag.name}
                        <X 
                          className="h-3 w-3 cursor-pointer hover:text-red-300 transition-colors" 
                          onClick={() => setFormData(prev => ({ ...prev, tag_ids: prev.tag_ids.filter(id => id !== tagId) }))}
                        />
                      </Badge>
                    );
                  })}
                </div>
                <Input
                  placeholder="Type a tag and press Enter..."
                  className="rounded-xl h-11 bg-white/50 dark:bg-slate-950/50 border-slate-200"
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      const val = e.currentTarget.value.trim();
                      if (!val) return;
                      
                      // Check if tag already exists
                      const existingTag = tags.find(t => t.name.toLowerCase() === val.toLowerCase());
                      if (existingTag) {
                        if (!formData.tag_ids.includes(existingTag.id)) {
                          setFormData(prev => ({ ...prev, tag_ids: [...prev.tag_ids, existingTag.id] }));
                        }
                      } else {
                        // Create new tag via API
                        try {
                          const slug = val.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-');
                          const newTag = await blogApi.createTag({ name: val, slug });
                          setTags(prev => [...prev, newTag]);
                          setFormData(prev => ({ ...prev, tag_ids: [...prev.tag_ids, newTag.id] }));
                        } catch (err: any) {
                          toast.error(err.message || "Failed to create new tag");
                        }
                      }
                      e.currentTarget.value = "";
                    }
                  }}
                />
                <p className="text-[10px] text-slate-400">Press Enter or comma to add a tag.</p>
              </div>
            </CardContent>
          </Card>

          {/* SEO Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <CardTitle className="text-sm font-extrabold uppercase tracking-[0.2em] text-indigo-500/80 flex items-center gap-2">
                <Globe className="h-4 w-4" /> SEO
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-400">SEO Title</Label>
                <Input
                  name="seo_title"
                  placeholder={formData.title || "Page title for search engines"}
                  value={formData.seo_title}
                  onChange={handleChange}
                  maxLength={70}
                  className="rounded-xl text-sm bg-white/50 dark:bg-slate-950/50 border-slate-200"
                />
                <div className="flex justify-between">
                  <span className="text-[10px] text-slate-400">Recommended: 50–70 chars</span>
                  <span className={cn(
                    "text-[10px] font-semibold",
                    formData.seo_title.length > 70 ? "text-red-500" : formData.seo_title.length > 50 ? "text-emerald-500" : "text-slate-400"
                  )}>{formData.seo_title.length}/70</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Meta Description</Label>
                <Textarea
                  name="seo_description"
                  placeholder={formData.excerpt || "Brief description for search results..."}
                  value={formData.seo_description}
                  onChange={handleChange}
                  maxLength={160}
                  rows={3}
                  className="rounded-xl text-sm bg-white/50 dark:bg-slate-950/50 border-slate-200 resize-none"
                />
                <div className="flex justify-between">
                  <span className="text-[10px] text-slate-400">Recommended: 120–160 chars</span>
                  <span className={cn(
                    "text-[10px] font-semibold",
                    formData.seo_description.length > 160 ? "text-red-500" : formData.seo_description.length > 120 ? "text-emerald-500" : "text-slate-400"
                  )}>{formData.seo_description.length}/160</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-600 dark:text-slate-400">Keywords</Label>
                <Input
                  name="seo_keywords"
                  placeholder="keyword1, keyword2, keyword3"
                  value={formData.seo_keywords}
                  onChange={handleChange}
                  className="rounded-xl text-sm bg-white/50 dark:bg-slate-950/50 border-slate-200"
                />
              </div>
              {/* SEO preview */}
              {(formData.seo_title || formData.title) && (
                <div className="mt-2 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                  <p className="text-[10px] font-bold uppercase text-slate-400 mb-2">Search Preview</p>
                  <p className="text-indigo-600 text-sm font-semibold leading-tight line-clamp-1">
                    {formData.seo_title || formData.title}
                  </p>
                  <p className="text-emerald-600 text-[10px] mt-0.5">
                    yoursite.com/blog/{formData.slug || 'article-slug'}
                  </p>
                  <p className="text-slate-500 text-xs mt-1 line-clamp-2 leading-relaxed">
                    {formData.seo_description || formData.excerpt || 'No description provided.'}
                  </p>
                </div>
              )}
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
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-8 duration-500">
        {!showAISidebar && (
          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur text-xs font-bold px-3 py-1.5 rounded-full shadow-lg border border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 animate-bounce">
            Need help writing? ✨
          </div>
        )}
        <Button
          onClick={() => setShowAISidebar(!showAISidebar)}
          className={cn(
            "rounded-full w-14 h-14 shadow-2xl transition-all duration-300 border-2 border-white dark:border-slate-800",
            showAISidebar 
              ? "bg-slate-800 hover:bg-slate-700 text-white rotate-12" 
              : "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 hover:scale-105"
          )}
          size="lg"
        >
          {showAISidebar ? <X className="h-6 w-6 text-white" /> : <Sparkles className="h-6 w-6 text-white" />}
        </Button>
      </div>

      {/* AI Sidebar */}
      {showAISidebar && (
        <Card className="fixed right-6 top-24 bottom-24 w-80 z-30 shadow-2xl border border-white/20 dark:border-slate-800/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl rounded-[2rem] overflow-hidden animate-in slide-in-from-right-8 duration-500 flex flex-col">
          <CardHeader className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-6 shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-extrabold flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                AI Assistant
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAISidebar(false)}
                className="h-8 w-8 p-0 text-white/80 hover:text-white hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-6 overflow-y-auto flex-1 custom-scrollbar">
            <div className="grid gap-3">
              <Button
                onClick={handleEnhanceContent}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start h-12 rounded-xl bg-white/50 dark:bg-slate-950/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold transition-all shadow-sm"
                variant="outline"
              >
                <Sparkles className="h-4 w-4 mr-3 text-indigo-500" />
                Enhance Content
              </Button>
              
              <Button
                onClick={handleOptimizeTitle}
                disabled={aiLoading || !formData.title}
                className="w-full justify-start h-12 rounded-xl bg-white/50 dark:bg-slate-950/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold transition-all shadow-sm"
                variant="outline"
              >
                <Type className="h-4 w-4 mr-3 text-violet-500" />
                Optimize Title
              </Button>
              
              <Button
                onClick={handleFixGrammar}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start h-12 rounded-xl bg-white/50 dark:bg-slate-950/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold transition-all shadow-sm"
                variant="outline"
              >
                <Check className="h-4 w-4 mr-3 text-emerald-500" />
                Fix Grammar
              </Button>
              
              <Button
                onClick={handleValidateContent}
                disabled={aiLoading || !formData.content}
                className="w-full justify-start h-12 rounded-xl bg-white/50 dark:bg-slate-950/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold transition-all shadow-sm"
                variant="outline"
              >
                <FileText className="h-4 w-4 mr-3 text-blue-500" />
                Validate Content
              </Button>
            </div>

            {aiInsights && (
              <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
                <h4 className="font-extrabold text-sm uppercase tracking-wider text-slate-500 dark:text-slate-400">Content Insights</h4>
                <div className="grid gap-3">
                  <div className="p-3 rounded-xl bg-white/50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 flex justify-between items-center shadow-sm">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Originality</span>
                    <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">{aiInsights.originality || 'N/A'}/100</Badge>
                  </div>
                  <div className="p-3 rounded-xl bg-white/50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 flex justify-between items-center shadow-sm">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Value</span>
                    <Badge variant="secondary" className="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">{aiInsights.value || 'N/A'}/100</Badge>
                  </div>
                  <div className="p-3 rounded-xl bg-white/50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 flex justify-between items-center shadow-sm">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Engagement</span>
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">{aiInsights.engagement || 'N/A'}/100</Badge>
                  </div>
                </div>
              </div>
            )}

            {aiSuggestions.length > 0 && (
              <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
                <h4 className="font-extrabold text-sm uppercase tracking-wider text-slate-500 dark:text-slate-400">Suggestions</h4>
                <div className="space-y-2">
                  {aiSuggestions.map((suggestion, index) => (
                    <div key={index} className="text-xs text-slate-700 dark:text-slate-300 p-3 bg-white/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl leading-relaxed shadow-sm flex gap-3">
                      <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{suggestion}</span>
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
