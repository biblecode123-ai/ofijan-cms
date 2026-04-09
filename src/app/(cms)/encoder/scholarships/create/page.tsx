"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { scholarshipApi, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  Plus, 
  Loader2, 
  ArrowLeft, 
  Globe, 
  Calendar, 
  Link as LinkIcon, 
  Info,
  ChevronRight,
  School,
  Sparkles,
  Search
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function CreateScholarshipPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    deadline: "",
    application_link: "",
    requirements: "",
    benefits: "",
    amount: 0,
    currency: "USD",
    country: "",
    education_level: "",
  });

  React.useEffect(() => {
    const initPage = async () => {
      try {
        const userData = await authApi.getCurrentUser();
        if (userData && userData.id) {
          setCurrentUserId(Number(userData.id));
        }
      } catch (err) {
        console.error("Initialization error:", err);
      }
    };
    initPage();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      toast.error("User not authenticated.");
      return;
    }

    if (!formData.title.trim()) return toast.error("Title is required");
    if (!formData.deadline) return toast.error("Deadline is required");
    if (!formData.country.trim()) return toast.error("Country is required");

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        created_by: currentUserId,
        is_active: true,
        is_fully_funded: true,
      };
      await scholarshipApi.create(payload);
      toast.success("Scholarship published!");
      router.push("/encoder/scholarships");
    } catch (err: any) {
      toast.error(err.message || "Failed to publish");
    } finally {
      setIsSubmitting(false);
    }
  };

  const levels = [
    { value: "high_school", label: "High School" },
    { value: "undergraduate", label: "Undergraduate" },
    { value: "graduate", label: "Graduate" },
    { value: "postgraduate", label: "Postgraduate" },
    { value: "phd", label: "PhD" },
    { value: "any", label: "General Admission" },
  ];

  const countries = [
    { code: "ET", name: "Ethiopia" },
    { code: "US", name: "USA" },
    { code: "UK", name: "United Kingdom" },
    { code: "CN", name: "China" },
    { code: "DE", name: "Germany" },
    { code: "TR", name: "Turkey" },
    { code: "CA", name: "Canada" },
    { code: "AU", name: "Australia" },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => router.push("/encoder/scholarships")}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <School className="h-3 w-3" />
              Education Portal
              <ChevronRight className="h-3 w-3" />
              Opportunities
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              New Scholarship
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                onClick={() => router.push("/encoder/scholarships")}
                className="rounded-2xl border-slate-200 dark:border-slate-800 font-medium"
            >
                Cancel
            </Button>
            <Button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
            >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
                Publish Opportunity
            </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Content Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Info className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Discovery Info</CardTitle>
              </div>
              <CardDescription className="text-slate-500 dark:text-slate-400">Essential information that students will see first.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="grid gap-3">
                <Label htmlFor="title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Opportunity Title</Label>
                <Input
                  id="title"
                  placeholder="e.g. AAU Engineering Full Scholarship 2024"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              <div className="grid gap-3">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Comprehensive Overview</Label>
                <Textarea
                  id="description"
                  placeholder="Detailed description of the program and objectives..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={5}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 resize-none transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="grid gap-3">
                  <Label htmlFor="requirements" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Eligibility Criteria</Label>
                  <Textarea
                    id="requirements"
                    placeholder="GPA, Language requirements, Age limits..."
                    value={formData.requirements}
                    onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                    className="rounded-2xl bg-white/40 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 min-h-[120px]"
                  />
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="benefits" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Program Benefits</Label>
                  <Textarea
                    id="benefits"
                    placeholder="Stipend, Tuition, Housing, Travel..."
                    value={formData.benefits}
                    onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
                    className="rounded-2xl bg-white/40 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 min-h-[120px]"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Cards */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden sticky top-8">
             <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Globe className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Logistics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="country" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Destination Country</Label>
                <div className="relative">
                  <select
                    id="country"
                    className="flex h-14 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 pl-12 pr-4 text-lg font-medium outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    required
                  >
                    <option value="">Select Region...</option>
                    {countries.map(c => (
                      <option key={c.code} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  <Search className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                </div>
              </div>

              <div className="grid gap-3">
                <Label htmlFor="deadline" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Submission Deadline</Label>
                <div className="relative">
                  <Input
                    id="deadline"
                    type="date"
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 pl-12 text-lg focus:ring-indigo-500"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    required
                  />
                  <Calendar className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="grid gap-3">
                  <Label htmlFor="amount" className="text-xs font-extrabold text-slate-500 uppercase tracking-widest ml-1">Value</Label>
                  <Input
                    id="amount"
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="rounded-2xl h-12 bg-white/40 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="currency" className="text-xs font-extrabold text-slate-500 uppercase tracking-widest ml-1">Unit</Label>
                  <select
                    id="currency"
                    className="h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-950/40 px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="ETB">ETB (Br)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3">
                <Label htmlFor="education_level" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Academic Tier</Label>
                <select
                  id="education_level"
                  className="flex h-14 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-4 py-2 text-lg font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                  value={formData.education_level}
                  onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
                >
                  <option value="">Select Level...</option>
                  {levels.map(l => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 border-t border-slate-100 dark:border-slate-800 pt-6">
                <Label htmlFor="application_link" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">External Portal</Label>
                <div className="relative">
                  <Input
                    id="application_link"
                    type="url"
                    placeholder="https://univ-admission.org"
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 pl-12 focus:ring-indigo-500"
                    value={formData.application_link}
                    onChange={(e) => setFormData({ ...formData, application_link: e.target.value })}
                  />
                  <LinkIcon className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                </div>
              </div>

               <div className="pt-4">
                <Button 
                    className="w-full h-16 rounded-[2rem] bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-2xl shadow-indigo-500/30 border-none font-extrabold text-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-3"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : <Plus className="h-6 w-6" />}
                    Publish Opportunity
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
