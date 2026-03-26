"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { scholarshipApi, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Loader2, ArrowLeft, Globe, Calendar, Link as LinkIcon, Info } from "lucide-react";

type FundingType = "fully_funded" | "partially_funded" | "paid";

export default function CreateScholarshipPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    funding_type: "fully_funded" as FundingType,
    deadline: "",
    application_link: "",
    requirements: "",
    benefits: "",
    amount: 0,
    currency: "USD",
    country: "",
    education_level: "",
  });

  // Initialize - get current user
  React.useEffect(() => {
    const initPage = async () => {
      try {
        const userData = await authApi.getCurrentUser();
        if (userData && userData.id) {
          setCurrentUserId(Number(userData.id));
        }
      } catch (err) {
        console.error("Initialization error:", err);
        toast.error("Failed to load user data");
      }
    };
    initPage();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentUserId) {
      toast.error("User not authenticated. Please log in again.");
      return;
    }

    if (!formData.title.trim()) {
      toast.error("Scholarship title is required");
      return;
    }
    if (!formData.deadline) {
      toast.error("Deadline is required");
      return;
    }
    if (!formData.country.trim()) {
      toast.error("Country is required");
      return;
    }

    try {
      setIsSubmitting(true);
      
      const payload = {
        ...formData,
        created_by: currentUserId,
        is_active: true,
        is_fully_funded: formData.funding_type === "fully_funded",
      };

      await scholarshipApi.create(payload);
      
      toast.success("Scholarship published successfully!");
      router.push("/encoder/scholarships");
    } catch (err: any) {
      console.error("Submission error:", err);
      toast.error(err.message || "Failed to publish scholarship");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container max-w-3xl py-8 space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="mb-2 -ml-2 text-slate-500 hover:text-primary"
            onClick={() => router.push("/encoder/scholarships")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Scholarships
          </Button>
          <h1 className="text-2xl font-bold text-slate-900">Create Scholarship</h1>
          <p className="text-slate-500">Fill in the details below to create a new scholarship opportunity.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="border-b bg-slate-50 py-4">
            <div className="flex items-center gap-2 text-[#594fb6]">
              <Info className="h-5 w-5" />
              <CardTitle className="text-lg">Basic Information</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="title">
                Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g. Full Undergraduate Scholarship at Addis Ababa University"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Provide a comprehensive overview of the scholarship..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={4}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="requirements">Requirements</Label>
                <Textarea
                  id="requirements"
                  placeholder="GPA, test scores, etc."
                  value={formData.requirements}
                  onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="benefits">Benefits</Label>
                <Textarea
                  id="benefits"
                  placeholder="Tuition, stipend, travel..."
                  value={formData.benefits}
                  onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Classification */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="border-b bg-slate-50 py-4">
            <div className="flex items-center gap-2 text-[#594fb6]">
              <Globe className="h-5 w-5" />
              <CardTitle className="text-lg">Classification & Details</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="funding_type">Funding Type</Label>
              <select
                id="funding_type"
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                value={formData.funding_type}
                onChange={(e) => setFormData({ ...formData, funding_type: e.target.value as FundingType })}
              >
                <option value="fully_funded">Fully Funded</option>
                <option value="partially_funded">Partially Funded</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="country">
                  Country <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="country"
                  placeholder="e.g. Ethiopia"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="deadline">
                  Deadline <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="deadline"
                    type="date"
                    className="pl-9"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Currency</Label>
                <select
                  id="currency"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                >
                  <option value="USD">USD</option>
                  <option value="ETB">ETB</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="education_level">Education Level</Label>
              <select
                id="education_level"
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                value={formData.education_level}
                onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
              >
                <option value="">Select level</option>
                <option value="high_school">High School</option>
                <option value="undergraduate">Undergraduate</option>
                <option value="graduate">Graduate</option>
                <option value="postgraduate">Postgraduate</option>
                <option value="phd">PhD</option>
                <option value="any">Any</option>
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="application_link">Application Link</Label>
              <div className="relative">
                <LinkIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400 pointer-events-none" />
                <Input
                  id="application_link"
                  type="url"
                  placeholder="https://official-portal.com"
                  className="pl-9"
                  value={formData.application_link}
                  onChange={(e) => setFormData({ ...formData, application_link: e.target.value })}
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="bg-slate-50 border-t p-4 flex gap-3">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => router.push("/encoder/scholarships")}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting || !currentUserId}
              className="flex-1 bg-[#594fb6] hover:bg-[#594fb6]/90"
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
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
