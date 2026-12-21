"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { adApi, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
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
  ChevronRight,
  Sparkles,
  Settings2,
  Rocket
} from "lucide-react";
import { cn } from "@/lib/utils";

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
        // Not fatal: the backend sets created_by from the login.
        console.warn("Couldn't load the current user:", err);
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
      
      if (selectedFiles.length + files.length > 1) {
        setFormData(prev => ({ ...prev, is_slideshow: true }));
      }
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(previews[index].url);
    setPreviews(prev => prev.filter((_, i) => i !== index));
    
    if (selectedFiles.length - 1 <= 1) {
      setFormData(prev => ({ ...prev, is_slideshow: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return toast.error("Title is required");

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        ...(currentUserId ? { created_by: currentUserId } : {}),
        slideshow_timer: Math.min(30000, Math.max(1000, Number(formData.slideshow_timer) || 5000)),
        media: selectedFiles,
      };
      await adApi.create(payload);
      toast.success("Campaign launched!");
      router.push("/admin/ads/legacy");
    } catch (err: any) {
      toast.error(err.message || "Failed to create campaign");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-census-ink/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => router.push("/admin/ads/legacy")}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-stone-700/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <Rocket className="h-3 w-3" />
              Promotion Hub
              <ChevronRight className="h-3 w-3" />
              Ad Campaigns
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-census-ink">
              New Campaign
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                onClick={() => router.push("/admin/ads/legacy")}
                className="rounded-2xl border-stone-200 dark:border-stone-700"
            >
                Cancel
            </Button>
            <Button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
            >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Rocket className="h-4 w-4 mr-2" />}
                Launch Campaign
            </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-stone-200/50 dark:shadow-none bg-white/60 dark:bg-stone-800/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Info className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-census-ink dark:text-stone-100">Content Design</CardTitle>
              </div>
              <CardDescription className="text-[#78716C] dark:text-[#A8A29E]">Define the visual and textual assets for your campaign.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="grid gap-3">
                <Label htmlFor="title" className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1">Campaign Name</Label>
                <Input
                  id="title"
                  placeholder="e.g. Summer Promo 2024"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-stone-900/50 border-stone-200 dark:border-stone-700 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              <div className="grid gap-3">
                <Label htmlFor="description" className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1">Brief Description</Label>
                <Textarea
                  id="description"
                  placeholder="Primary objective or call to action..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="rounded-2xl bg-white/50 dark:bg-stone-900/50 border-stone-200 dark:border-stone-700 focus:ring-indigo-500 resize-none transition-all"
                  required
                />
              </div>

              <div className="pt-4 border-t border-stone-200/70 dark:border-stone-700">
                <Label className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1 block mb-4">Ad Assets</Label>
                <div 
                  className="border-2 border-dashed border-indigo-200 dark:border-indigo-900/50 rounded-[2.5rem] p-12 text-center hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all cursor-pointer group"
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
                  <div className="bg-indigo-100 dark:bg-indigo-900/30 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-200/50">
                    <Plus className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-xl font-bold text-census-ink dark:text-stone-200">Drop creative media</h3>
                  <p className="text-sm text-[#78716C] mt-2">Maximum 10MB per file. High-res images or MP4.</p>
                </div>

                {previews.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-8">
                    {previews.map((preview, index) => (
                      <div key={index} className="relative group aspect-video rounded-2xl overflow-hidden border-4 border-white dark:border-stone-700 shadow-xl bg-stone-200/60">
                        {preview.type === 'video' ? (
                          <div className="w-full h-full flex items-center justify-center bg-census-ink/90 backdrop-blur-sm">
                            <Video className="h-8 w-8 text-indigo-400" />
                          </div>
                        ) : (
                          <img src={preview.url} alt="Preview" className="w-full h-full object-cover" />
                        )}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button 
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="h-10 w-10 rounded-2xl shadow-lg hover:scale-110 transition-transform"
                            onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                        <Badge className="absolute bottom-3 left-3 bg-indigo-600 text-white border-none text-[10px] font-bold rounded-lg px-2 py-0.5 shadow-lg">
                          {preview.type.toUpperCase()}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-2xl shadow-stone-200/50 dark:shadow-none bg-white/60 dark:bg-stone-800/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Sparkles className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-census-ink dark:text-stone-100">Animation Logic</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
               <div className="flex items-center justify-between p-6 rounded-3xl bg-indigo-50/30 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30 transition-all hover:border-indigo-400/50">
                <div className="space-y-1">
                  <Label className="text-lg font-bold text-census-ink dark:text-stone-200">Enable Slideshow</Label>
                  <p className="text-xs text-[#78716C]">Enable automatic rotation between multiple images/videos.</p>
                </div>
                <Switch 
                  checked={formData.is_slideshow} 
                  onCheckedChange={(checked) => setFormData({ ...formData, is_slideshow: checked })}
                  disabled={selectedFiles.length <= 1}
                />
              </div>

              {formData.is_slideshow && (
                <div className="grid gap-4 animate-in slide-in-from-top-4 duration-500 bg-white/40 dark:bg-census-paper/40 p-6 rounded-3xl border border-stone-200/70 dark:border-stone-700 shadow-inner">
                  <Label htmlFor="timer" className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1">Transition Speed</Label>
                  <div className="flex items-center gap-4">
                    <div className="relative flex-1">
                         <Input
                          id="timer"
                          type="number"
                          step={1000}
                          min={1000}
                      max={30000}
                          className="h-14 rounded-2xl bg-white/50 dark:bg-stone-900/50 border-stone-200 dark:border-stone-700 focus:ring-indigo-500 font-mono text-lg pl-12"
                          value={formData.slideshow_timer}
                          onChange={(e) => setFormData({ ...formData, slideshow_timer: Number(e.target.value) })}
                        />
                        <Clock className="absolute left-4 top-4.5 h-5 w-5 text-[#A8A29E]" />
                    </div>
                    <span className="text-sm font-bold text-indigo-500 whitespace-nowrap bg-indigo-50 dark:bg-indigo-900/30 px-4 py-2 rounded-xl">
                        {(formData.slideshow_timer / 1000).toFixed(1)}s Delay
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-stone-200/50 dark:shadow-none bg-white/60 dark:bg-stone-800/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden sticky top-8">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Settings2 className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-census-ink dark:text-stone-100">Logistics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="grid gap-3">
                <Label htmlFor="ad_type" className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1">Engagement Format</Label>
                <select
                  id="ad_type"
                  className="flex h-14 w-full rounded-2xl border border-stone-200 dark:border-stone-700 bg-white/50 dark:bg-stone-900/50 px-4 py-2 text-lg font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                  value={formData.ad_type}
                  onChange={(e) => setFormData({ ...formData, ad_type: e.target.value })}
                >
                  <option value="banner">Static Banner</option>
                  <option value="popup">Modal Trigger</option>
                  <option value="video">Auto-Play Video</option>
                  <option value="text">Direct Link</option>
                </select>
              </div>

              <div className="grid gap-3">
                <Label htmlFor="placement" className="text-sm font-bold text-[#44403C] dark:text-[#D6D3D1] ml-1">Platform Position</Label>
                <select
                  id="placement"
                   className="flex h-14 w-full rounded-2xl border border-stone-200 dark:border-stone-700 bg-white/50 dark:bg-stone-900/50 px-4 py-2 text-lg font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                  value={formData.placement}
                  onChange={(e) => setFormData({ ...formData, placement: e.target.value })}
                >
                  <option value="header">Global Header</option>
                  <option value="sidebar">Active Sidebar</option>
                  <option value="content">Contextual (News/Blog)</option>
                  <option value="footer">Sticky Footer</option>
                </select>
              </div>

              <div className="space-y-4 pt-4 border-t border-stone-200/70 dark:border-stone-700">
                  <div className="grid gap-3">
                    <Label htmlFor="start_date" className="text-xs font-extrabold text-[#78716C] uppercase tracking-widest ml-1">Activation Date</Label>
                    <div className="relative">
                      <Input
                        id="start_date"
                        type="date"
                         className="rounded-2xl h-14 bg-white/50 dark:bg-stone-900/50 border-stone-200 dark:border-stone-700 pl-12 text-lg focus:ring-indigo-500"
                        value={formData.start_date}
                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                        required
                      />
                      <Calendar className="absolute left-4 top-4.5 h-5 w-5 text-[#A8A29E]" />
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <Label htmlFor="expiration_date" className="text-xs font-extrabold text-[#78716C] uppercase tracking-widest ml-1">Campaign End</Label>
                    <div className="relative">
                      <Input
                        id="expiration_date"
                        type="date"
                         className="rounded-2xl h-14 bg-white/50 dark:bg-stone-900/50 border-stone-200 dark:border-stone-700 pl-12 text-lg focus:ring-indigo-500"
                        value={formData.expiration_date}
                        onChange={(e) => setFormData({ ...formData, expiration_date: e.target.value })}
                        required
                      />
                      <Calendar className="absolute left-4 top-4.5 h-5 w-5 text-[#A8A29E]" />
                    </div>
                  </div>
              </div>

               <div className="flex items-center justify-between p-6 rounded-3xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100/50 dark:border-emerald-900/30">
                <div className="space-y-1">
                  <Label className="text-lg font-bold text-emerald-700 dark:text-emerald-400">Live Status</Label>
                   <p className="text-[10px] text-emerald-600/80 font-bold uppercase tracking-wider">Deploy instantly</p>
                </div>
                <Switch 
                  checked={formData.is_active} 
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
              </div>

              <div className="pt-4">
                <Button 
                    type="button"
                    className="w-full h-16 rounded-[2rem] bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-2xl shadow-indigo-500/30 border-none font-extrabold text-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-3"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : <Rocket className="h-6 w-6" />}
                    Launch Campaign
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
