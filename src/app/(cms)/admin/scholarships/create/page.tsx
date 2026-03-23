"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  scholarshipApi,
  scholarshipTypeApi,
  type ScholarshipType,
} from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Loader2, ArrowLeft, Globe, DollarSign, Calendar, Link as LinkIcon, Info, Mail, Phone, Image as ImageIcon } from "lucide-react";

// Default form state
const emptyForm = {
  title: "",
  description: "",
  country: "",
  deadline: "",
  application_link: "",
  scholarship_type_id: 0,
  requirements: "",
  benefits: "",
  amount: 0,
  currency: "USD",
  education_level: "",
  max_applicants: 0,
  contact_email: "",
  contact_phone: "",
  is_fully_funded: false,
  image: "",
};

export default function CreateScholarshipPage() {
  const router = useRouter();
  const [scholarshipTypes, setScholarshipTypes] = useState<ScholarshipType[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ ...emptyForm });

  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const data = await scholarshipTypeApi.getAll();
        setScholarshipTypes(data || []);
      } catch (err) {
        console.error("Failed to fetch scholarship types:", err);
        toast.error("Failed to load scholarship types");
      } finally {
        setLoadingTypes(false);
      }
    };
    fetchTypes();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (!formData.title.trim()) {
      toast.error("Scholarship title is required");
      return;
    }
    if (!formData.deadline) {
      toast.error("Deadline is required");
      return;
    }
    if (formData.scholarship_type_id === 0) {
      toast.error("Please select a scholarship type");
      return;
    }

    try {
      setIsSubmitting(true);
      await scholarshipApi.create({
        ...formData,
        scholarship_type_id: formData.scholarship_type_id,
        // Ensure amount is handled as number if empty
        amount: formData.amount || undefined,
        max_applicants: formData.max_applicants || undefined,
      });
      
      toast.success("Scholarship created successfully!");
      // Redirect back to the list
      router.push("/admin/scholarships");
    } catch (err: any) {
      console.error("Failed to create scholarship:", err);
      toast.error(err.message || "Failed to create scholarship");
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
            onClick={() => router.push("/admin/scholarships")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Scholarships
          </Button>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Create New Scholarship</h1>
          <p className="text-muted-foreground">Add a new opportunity for students on the platform.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <Info className="h-5 w-5" />
                <CardTitle className="text-lg">Basic Information</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="title" className="text-sm font-semibold">
                  Scholarship Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="title"
                  placeholder="e.g. Mastercard Foundation Scholars Program at MUST"
                  className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description" className="text-sm font-semibold">Detailed Description</Label>
                <Textarea
                  id="description"
                  placeholder="Provide a comprehensive overview of the scholarship..."
                  className="min-h-[150px] bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="requirements" className="text-sm font-semibold">Admission Requirements</Label>
                  <Textarea
                    id="requirements"
                    placeholder="GPA, test scores, documents..."
                    className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.requirements}
                    onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="benefits" className="text-sm font-semibold">Benefits & Coverage</Label>
                  <Textarea
                    id="benefits"
                    placeholder="Tuition, stipend, travel..."
                    className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.benefits}
                    onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <DollarSign className="h-5 w-5" />
                <CardTitle className="text-lg">Financials & Eligibility</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="amount" className="text-sm font-semibold">Scholarship Amount</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="amount"
                      type="number"
                      placeholder="0"
                      className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="currency" className="text-sm font-semibold">Currency</Label>
                  <select
                    id="currency"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-primary outline-none transition-all"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="ETB">ETB (Birr)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-blue-50/50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/50">
                <div className="space-y-0.5">
                  <Label htmlFor="is_fully_funded" className="text-sm font-semibold cursor-pointer">Fully Funded</Label>
                  <p className="text-xs text-muted-foreground">Covers all costs including tuition and living.</p>
                </div>
                <input
                  type="checkbox"
                  id="is_fully_funded"
                  className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                  checked={formData.is_fully_funded}
                  onChange={(e) => setFormData({ ...formData, is_fully_funded: e.target.checked })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="grid gap-2">
                  <Label htmlFor="education_level" className="text-sm font-semibold">Required Education Level</Label>
                  <select
                    id="education_level"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm ring-offset-background outline-none transition-all"
                    value={formData.education_level}
                    onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
                  >
                    <option value="">Any Level</option>
                    <option value="high_school">High School</option>
                    <option value="undergraduate">Undergraduate (Bachelor)</option>
                    <option value="graduate">Graduate (Master)</option>
                    <option value="postgraduate">Post-Graduate</option>
                    <option value="phd">PhD / Doctorate</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="max_applicants" className="text-sm font-semibold">Max Applicants (Optional)</Label>
                  <Input
                    id="max_applicants"
                    type="number"
                    placeholder="Unlimited"
                    className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.max_applicants || ""}
                    onChange={(e) => setFormData({ ...formData, max_applicants: Number(e.target.value) })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Controls */}
        <div className="space-y-6">
          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm sticky top-8">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <Globe className="h-5 w-5" />
                <CardTitle className="text-lg">Publishing Details</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="grid gap-2">
                <Label htmlFor="scholarship_type_id" className="text-sm font-semibold">
                  Scholarship Type <span className="text-destructive">*</span>
                </Label>
                <select
                  id="scholarship_type_id"
                  className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-primary outline-none transition-all"
                  value={formData.scholarship_type_id}
                  disabled={loadingTypes}
                  onChange={(e) => setFormData({ ...formData, scholarship_type_id: Number(e.target.value) })}
                >
                  <option value={0}>Select Type</option>
                  {scholarshipTypes.map((t) => (
                    <option key={t.id} value={t.id}>{t.type_name}</option>
                  ))}
                </select>
                {loadingTypes && <p className="text-xs text-muted-foreground animate-pulse">Loading types...</p>}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="country" className="text-sm font-semibold text-slate-700 dark:text-slate-300">Target Country</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="country"
                    placeholder="Global/Ethiopia/USA"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="deadline" className="text-sm font-semibold">
                  Application Deadline <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="deadline"
                    type="date"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800 w-full"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="application_link" className="text-sm font-semibold">Official Link</Label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="application_link"
                    type="url"
                    placeholder="https://apply.here.edu"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.application_link}
                    onChange={(e) => setFormData({ ...formData, application_link: e.target.value })}
                  />
                </div>
              </div>

              <hr className="border-slate-100 dark:border-slate-800 my-2" />

              <div className="grid gap-2 pt-2">
                <Label htmlFor="image" className="text-sm font-semibold">Cover Image URL</Label>
                <div className="relative">
                  <ImageIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="image"
                    placeholder="https://path-to-image.webp"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.image}
                    onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="contact_email" className="text-xs text-muted-foreground">Admin Contact Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      id="contact_email"
                      type="email"
                      placeholder="info@ofijan.com"
                      className="h-8 pl-8 text-xs bg-transparent"
                      value={formData.contact_email}
                      onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="contact_phone" className="text-xs text-muted-foreground">Contact Phone</Label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      id="contact_phone"
                      placeholder="+251 9..."
                      className="h-8 pl-8 text-xs bg-transparent"
                      value={formData.contact_phone}
                      onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="bg-slate-50/50 dark:bg-slate-800/20 border-t p-4 flex flex-col gap-3">
              <Button 
                type="submit" 
                className="w-full shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Publish Scholarship
                  </>
                )}
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                className="w-full"
                onClick={() => router.push("/admin/scholarships")}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <p className="text-[10px] text-center text-muted-foreground px-2">
                Tip: Students with matching preferences will receive a Telegram notification instantly.
              </p>
            </CardFooter>
          </Card>
        </div>
      </form>
    </div>
  );
}
