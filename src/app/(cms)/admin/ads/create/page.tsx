"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { adApi, authApi } from "@/lib/api";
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
  Image as ImageIcon
} from "lucide-react";

export default function CreateAdPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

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
  const [previews, setPreviews] = useState<{url: string, type: string}[]>([]);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = await authApi.getCurrentUser();
        if (userData && userData.id) {
          setCurrentUserId(Number(userData.id));
        }
      } catch (err) {
        console.error("Auth error:", err);
        toast.error("Failed to load user session");
      }
    };
    fetchUser();
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...files]);
      
      const newPreviews = files.map(file => ({
        url: URL.createObjectURL(file),
        type: file.type.startsWith('video') ? 'video' : 'image'
      }));
      setPreviews(prev => [...prev, ...newPreviews]);
      
      // Auto-enable slideshow if multiple files
      if (selectedFiles.length + files.length > 1) {
        setFormData(prev => ({ ...prev, is_slideshow: true }));
      }
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(previews[index].url);
    setPreviews(prev => prev.filter((_, i) => i !== index));
    
    // Disable slideshow if only 1 file left
    if (selectedFiles.length - 1 <= 1) {
      setFormData(prev => ({ ...prev, is_slideshow: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentUserId) {
      toast.error("User not found. Please log in again.");
      return;
    }

    if (!formData.title.trim()) return toast.error("Title is required");
    if (selectedFiles.length === 0 && formData.ad_type !== 'text') {
      return toast.error("Please upload at least one media file for this ad type");
    }

    try {
      setIsSubmitting(true);
      
      const payload = {
        ...formData,
        created_by: currentUserId,
        media: selectedFiles,
      };

      await adApi.create(payload);
      
      toast.success("Advertisement campaign created!");
      router.push("/admin/ads");
    } catch (err: any) {
      console.error("Ad creation error:", err);
      toast.error(err.message || "Failed to create ad campaign");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container max-w-5xl py-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="mb-2 -ml-2 text-muted-foreground hover:text-primary"
            onClick={() => router.push("/admin/ads")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Ads
          </Button>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Create Campaign</h1>
          <p className="text-muted-foreground">Launch a new advertisement placement across the platform.</p>
        </div>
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
                <Label className="text-sm font-semibold block mb-4">Media Files</Label>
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
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Upload Banner Images or Videos</h3>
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
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <Badge className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm border-none text-[10px]">
                          {preview.type === 'video' ? 'Video' : 'Image'}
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
                  disabled={selectedFiles.length <= 1}
                />
              </div>

              {formData.is_slideshow && (
                <div className="grid gap-2 animate-in slide-in-from-top-2">
                  <Label htmlFor="timer" className="text-sm font-semibold">Transition Timer (ms)</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="timer"
                      type="number"
                      step={1000}
                      min={1000}
                      className="max-w-[150px] bg-white/80 dark:bg-slate-950/80"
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
                <Label className="text-sm font-semibold">Immediate Activate</Label>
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
                disabled={isSubmitting || !currentUserId}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Launching Campaign...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Publish Campaign
                  </>
                )}
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                className="w-full"
                onClick={() => router.push("/admin/ads")}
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
