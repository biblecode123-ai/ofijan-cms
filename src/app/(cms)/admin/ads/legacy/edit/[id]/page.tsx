"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { adApi, authApi, type Ad } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { 
  Plus, 
  Loader2, 
  ArrowLeft, 
  Layout, 
  Calendar, 
  Info, 
  Upload, 
  X, 
  CheckCircle2, 
  Clock,
  Video,
  Image as ImageIcon,
  AlertCircle,
  Trash2
} from "lucide-react";

export default function EditAdPage() {
  const router = useRouter();
  const params = useParams();
  const adId = Number(params.id);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [existingAd, setExistingAd] = useState<Ad | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    ad_type: "banner",
    placement: "sidebar",
    start_date: new Date().toISOString().split('T')[0],
    expiration_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    is_active: true,
    is_slideshow: false,
    slideshow_timer: 5000,
  });

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{url: string, type: string, isExisting?: boolean, mediaId?: number}[]>([]);
  const [mediaToDelete, setMediaToDelete] = useState<number[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch current user
        // Not fatal: the backend sets created_by from the login.
        const userData = await authApi.getCurrentUser().catch(() => null);
        if (userData && userData.id) {
          setCurrentUserId(Number(userData.id));
        }

        // Fetch existing ad
        const adData = await adApi.getById(adId);
        setExistingAd(adData);

        if (adData) {
          setFormData({
            title: adData.title || "",
            description: adData.description || "",
            ad_type: adData.ad_type || "banner",
            placement: adData.placement || "sidebar",
            start_date: adData.start_date ? adData.start_date.split('T')[0] : new Date().toISOString().split('T')[0],
            expiration_date: adData.expiration_date ? adData.expiration_date.split('T')[0] : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            is_active: adData.is_active ?? true,
            is_slideshow: adData.is_slideshow ?? false,
            slideshow_timer: adData.slideshow_timer ?? 5000,
          });

          // Load existing media previews
          if (adData.media && adData.media.length > 0) {
            const existingPreviews = adData.media.map((m: any) => ({
              url: m.url || m.media_url || '',
              type: m.media_type || 'image',
              isExisting: true,
              mediaId: typeof m.id === 'number' ? m.id : Number(m.id) || undefined,
            }));
            setPreviews(existingPreviews);
          }
        }
      } catch (err) {
        console.error("Failed to fetch ad data:", err);
        toast.error((err as Error)?.message || "Failed to load advertisement data");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [adId]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...files]);
      
      const newPreviews = files.map(file => ({
        url: URL.createObjectURL(file),
        type: file.type.startsWith('video') ? 'video' : 'image',
        isExisting: false
      }));
      setPreviews(prev => [...prev, ...newPreviews]);
      
      // Auto-enable slideshow if multiple files
      if (selectedFiles.length + files.length > 1) {
        setFormData(prev => ({ ...prev, is_slideshow: true }));
      }
    }
  };

  const removeFile = (index: number) => {
    const preview = previews[index];
    
    // If it's existing media, mark for deletion
    // Existing media carries its own id: the preview index no longer matches
    // existingAd.media once earlier items have been removed.
    if (preview.isExisting && preview.mediaId) {
      const mediaId = preview.mediaId;
      if (!mediaToDelete.includes(mediaId)) {
        setMediaToDelete(prev => [...prev, mediaId]);
      }
    } else if (!preview.isExisting) {
      // New file - remove from selected files
      const newFileIndex = previews.slice(0, index).filter(p => !p.isExisting).length;
      setSelectedFiles(prev => prev.filter((_, i) => i !== newFileIndex));
    }
    
    if (!preview.isExisting) URL.revokeObjectURL(preview.url);
    setPreviews(prev => prev.filter((_, i) => i !== index));
    
    // Disable slideshow if only 1 file left
    if (previews.length - 1 <= 1) {
      setFormData(prev => ({ ...prev, is_slideshow: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    

    if (!formData.title.trim()) return toast.error("Title is required");

    try {
      setIsSubmitting(true);
      
      // Prepare the update payload
      const payload: any = {
        ...formData,
        ...(currentUserId ? { created_by: currentUserId } : {}),
        slideshow_timer: Math.min(30000, Math.max(1000, Number(formData.slideshow_timer) || 5000)),
      };

      // Handle media - new files and deletions
      if (selectedFiles.length > 0) {
        payload.media = selectedFiles;
      }
      
      if (mediaToDelete.length > 0) {
        payload.media_to_delete = mediaToDelete;
      }

      await adApi.update(adId, payload);
      
      toast.success("Advertisement campaign updated!");
      router.push("/admin/ads/legacy");
    } catch (err: any) {
      console.error("Ad update error:", err);
      toast.error(err.message || "Failed to update ad campaign");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container max-w-5xl py-8 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading advertisement...</p>
        </div>
      </div>
    );
  }

  if (!existingAd) {
    return (
      <div className="container max-w-5xl py-8 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2 text-center">
          <AlertCircle className="h-12 w-12 text-destructive opacity-50" />
          <h2 className="text-xl font-semibold">Advertisement Not Found</h2>
          <p className="text-muted-foreground mb-4">The advertisement you're trying to edit doesn't exist.</p>
          <Button onClick={() => router.push("/admin/ads/legacy")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to legacy ads
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-5xl py-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="mb-2 -ml-2 text-muted-foreground hover:text-primary"
            onClick={() => router.push("/admin/ads/legacy")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to legacy ads
          </Button>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Edit Campaign</h1>
          <p className="text-muted-foreground">Update your advertisement placement settings.</p>
        </div>
        <Badge variant="outline" className="text-sm">
          ID: {adId}
        </Badge>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <Info className="h-5 w-5" />
                <CardTitle className="text-lg">Campaign Content</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="title" className="text-sm font-semibold">Campaign Name</Label>
                <Input
                  id="title"
                  placeholder="e.g. Summer Scholarship 2026 Promo"
                  className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description" className="text-sm font-semibold">Description / Goal</Label>
                <Textarea
                  id="description"
                  placeholder="Describe the purpose of this ad campaign..."
                  className="min-h-[100px] bg-white/80 dark:bg-slate-950/80"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <Label className="text-sm font-semibold block mb-4">Media Files {existingAd?.media && existingAd.media.length > 0 && <span className="text-muted-foreground font-normal">(Existing media loaded)</span>}</Label>
                <div 
                  className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    multiple 
                    accept="image/*,video/*" 
                    onChange={handleFileSelect} 
                  />
                  <div className="bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Upload className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Upload Additional Banner Images or Videos</h3>
                  <p className="text-xs text-muted-foreground mt-1">High resolution PNG, JPG, or MP4 (Max 10MB)</p>
                </div>

                {previews.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6">
                    {previews.map((preview, index) => (
                      <div key={index} className="relative group aspect-video rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100">
                        {preview.type === 'video' ? (
                          <div className="w-full h-full flex items-center justify-center bg-slate-900">
                            <Video className="h-8 w-8 text-white/50" />
                          </div>
                        ) : (
                          <img src={preview.url} alt="Preview" className="w-full h-full object-contain" />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button 
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="h-8 w-8 rounded-full"
                            onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                          >
                            {preview.isExisting ? <Trash2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
                          </Button>
                        </div>
                        <Badge className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm border-none text-[10px]">
                          {preview.isExisting ? 'Existing' : preview.type === 'video' ? 'Video' : 'Image'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <Clock className="h-5 w-5" />
                <CardTitle className="text-lg">Slideshow Settings</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">Enable Slideshow</Label>
                  <p className="text-sm text-muted-foreground">Rotate multiple media files for this ad placement.</p>
                </div>
                <Switch 
                  checked={formData.is_slideshow} 
                  onCheckedChange={(checked) => setFormData({ ...formData, is_slideshow: checked })}
                  disabled={previews.length <= 1}
                />
              </div>

              {formData.is_slideshow && (
                <div className="grid gap-2 animate-in slide-in-from-top-2">
                  <Label htmlFor="timer" className="text-sm font-semibold">Transition Timer (ms)</Label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <Input
                      id="timer"
                      type="number"
                      step={1000}
                      min={1000}
                      max={30000}
                      className="w-full sm:max-w-[150px] bg-white/80 dark:bg-slate-950/80"
                      value={formData.slideshow_timer}
                      onChange={(e) => setFormData({ ...formData, slideshow_timer: Number(e.target.value) })}
                    />
                    <span className="text-sm text-muted-foreground">Milliseconds (5000 = 5 seconds)</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm sticky top-8">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <CheckCircle2 className="h-5 w-5" />
                <CardTitle className="text-lg">Targeting</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="grid gap-2">
                <Label htmlFor="ad_type" className="text-sm font-semibold">Ad Type</Label>
                <select
                  id="ad_type"
                  className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm"
                  value={formData.ad_type}
                  onChange={(e) => setFormData({ ...formData, ad_type: e.target.value })}
                >
                  <option value="banner">Banner</option>
                  <option value="popup">Popup Modal</option>
                  <option value="video">Auto-play Video</option>
                  <option value="text">Text Link</option>
                </select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="placement" className="text-sm font-semibold">Desktop Placement</Label>
                <select
                  id="placement"
                  className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm"
                  value={formData.placement}
                  onChange={(e) => setFormData({ ...formData, placement: e.target.value })}
                >
                  <option value="header">Top Header</option>
                  <option value="sidebar">Sidebar Container</option>
                  <option value="content">Inside Content (Blog/Quiz)</option>
                  <option value="footer">Sticky Footer</option>
                </select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="start_date" className="text-sm font-semibold">Start Date</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="start_date"
                    type="date"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="expiration_date" className="text-sm font-semibold">Expiration Date</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="expiration_date"
                    type="date"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80"
                    value={formData.expiration_date}
                    onChange={(e) => setFormData({ ...formData, expiration_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Label className="text-sm font-semibold">Active</Label>
                <Switch 
                  checked={formData.is_active} 
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
              </div>
            </CardContent>
            <CardFooter className="bg-slate-50/50 dark:bg-slate-800/20 border-t p-4 flex flex-col gap-3">
              <Button 
                type="submit" 
                className="w-full shadow-lg shadow-primary/20 transition-all hover:scale-[1.02]"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                className="w-full"
                onClick={() => router.push("/admin/ads/legacy")}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </CardFooter>
          </Card>
        </div>
      </form>
    </div>
  );
}
