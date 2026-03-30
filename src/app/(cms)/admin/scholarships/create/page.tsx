"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  scholarshipApi,
  scholarshipTypeApi,
  authApi,
} from "@/lib/api";
import { ALL_COUNTRIES } from "@/lib/countries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  Plus, 
  Loader2, 
  ArrowLeft, 
  Globe, 
  DollarSign, 
  Calendar, 
  Link as LinkIcon, 
  Info, 
  Upload, 
  X, 
  CheckCircle2, 
  Search,
  ChevronDown
} from "lucide-react";

// Types for form
type FundingType = "fully_funded" | "partially_funded" | "paid";

export default function CreateScholarshipPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const countryDropdownRef = useRef<HTMLDivElement>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    study_field: "",
    scholarship_type_id: "",
    deadline: "",
    application_link: "",
    requirements: "",
    benefits: "",
    amount: 0,
    currency: "USD",
    education_level: "",
    is_fully_funded: false,
    max_applicants: 100,
  });

  // Scholarship types state
  const [scholarshipTypes, setScholarshipTypes] = useState<any[]>([]);
  const [isLoadingTypes, setIsLoadingTypes] = useState(false);

  // Country selection state
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [countrySearch, setCountrySearch] = useState("");
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);

  // Image state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    const initPage = async () => {
      try {
        setIsLoadingTypes(true);
        const [userResponse, typesData] = await Promise.all([
          authApi.getCurrentUser(),
          scholarshipTypeApi.getAll()
        ]);

        if (userResponse && userResponse.id) {
          setCurrentUserId(Number(userResponse.id));
        }

        if (Array.isArray(typesData)) {
          setScholarshipTypes(typesData);
          if (typesData.length > 0) {
            setFormData(prev => ({ ...prev, scholarship_type_id: String(typesData[0].id) }));
          }
        }
      } catch (err) {
        console.error("Initialization error:", err);
        toast.error("Failed to load page data");
      } finally {
        setIsLoadingTypes(false);
      }
    };
    initPage();

    // Close dropdown on click outside
    const handleClickOutside = (event: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...files]);
      const newPreviews = files.map(file => URL.createObjectURL(file));
      setPreviews(prev => [...prev, ...newPreviews]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(previews[index]);
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const toggleCountry = (country: string) => {
    if (country === "Global") {
      setSelectedCountries(["Global"]);
      setIsCountryDropdownOpen(false);
      return;
    }

    setSelectedCountries(prev => {
      const filtered = prev.filter(c => c !== "Global");
      if (filtered.includes(country)) {
        return filtered.filter(c => c !== country);
      } else {
        return [...filtered, country];
      }
    });
  };

  const removeCountry = (country: string) => {
    setSelectedCountries(prev => prev.filter(c => c !== country));
  };

  const filteredCountries = ALL_COUNTRIES.filter(c => 
    c.toLowerCase().includes(countrySearch.toLowerCase()) && 
    !selectedCountries.includes(c)
  );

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
    if (selectedCountries.length === 0) {
      toast.error("Please select at least one target country");
      return;
    }

    try {
      setIsSubmitting(true);
      
      const payload = {
        ...formData,
        target_countries: selectedCountries.join(", "),
        country: selectedCountries[0], 
        created_by: currentUserId,
        images: selectedFiles,
        is_active: true,
      };

      await scholarshipApi.create(payload);
      
      toast.success("Scholarship published successfully!");
      router.push("/admin/scholarships");
    } catch (err: any) {
      console.error("Submission error:", err);
      toast.error(err.message || "Failed to publish scholarship");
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
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Publish Scholarship</h1>
          <p className="text-muted-foreground">Fill in the details below to create a new scholarship opportunity.</p>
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
                <Label htmlFor="title" className="text-sm font-semibold">Scholarship Title <span className="text-destructive">*</span></Label>
                <Input
                  id="title"
                  placeholder="e.g. Full Undergraduate Scholarship at Addis Ababa University"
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
                  className="min-h-[120px] bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="study_field" className="text-sm font-semibold">Study Field</Label>
                  <Input
                    id="study_field"
                    placeholder="e.g. Engineering, Computer Science..."
                    className="bg-white/80 dark:bg-slate-950/80"
                    value={formData.study_field}
                    onChange={(e) => setFormData({ ...formData, study_field: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="scholarship_type" className="text-sm font-semibold">Scholarship Type</Label>
                  <select
                    id="scholarship_type"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm outline-none"
                    value={formData.scholarship_type_id}
                    onChange={(e) => setFormData({ ...formData, scholarship_type_id: e.target.value })}
                  >
                    {scholarshipTypes.map(type => (
                      <option key={type.id} value={type.id}>{type.type_name || type.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="requirements" className="text-sm font-semibold">Requirements</Label>
                  <Textarea
                    id="requirements"
                    placeholder="GPA, test scores, etc."
                    className="bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.requirements}
                    onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="benefits" className="text-sm font-semibold">Benefits</Label>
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
                <Upload className="h-5 w-5" />
                <CardTitle className="text-lg">Scholarship Images (Optional)</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div 
                className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  multiple 
                  accept="image/*" 
                  onChange={handleFileSelect} 
                />
                <div className="bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Upload className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-sm font-semibold">Click or drag images to upload</h3>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG or WebP (Max 5MB per file)</p>
              </div>

              {previews.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                  {previews.map((preview, index) => (
                    <div key={index} className="relative group aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
                      <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                        className="absolute top-1 right-1 bg-destructive text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card className="border-none shadow-premium-sm overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm sticky top-8">
            <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-800/50 py-4">
              <div className="flex items-center gap-2 text-primary">
                <CheckCircle2 className="h-5 w-5" />
                <CardTitle className="text-lg">Classification</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">


              {/* Target Countries Multi-Select */}
              <div className="grid gap-2 relative" ref={countryDropdownRef}>
                <Label className="text-sm font-semibold">Target Countries <span className="text-destructive">*</span></Label>
                
                <div 
                  className="min-h-[40px] p-1.5 flex flex-wrap gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 cursor-pointer transition-all hover:border-primary/50"
                  onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                >
                  {selectedCountries.length === 0 ? (
                    <span className="text-sm text-muted-foreground ml-2 my-auto flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5" />
                      Select countries...
                    </span>
                  ) : (
                    selectedCountries.map(country => (
                      <Badge key={country} variant="secondary" className="flex items-center gap-1 py-0.5 px-2 bg-primary/10 text-primary border-primary/20">
                        {country}
                        <X 
                          className="h-3 w-3 cursor-pointer hover:text-destructive transition-colors" 
                          onClick={(e) => { e.stopPropagation(); removeCountry(country); }}
                        />
                      </Badge>
                    ))
                  )}
                  <div className="ml-auto my-auto pr-1">
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isCountryDropdownOpen ? 'rotate-180' : ''}`} />
                  </div>
                </div>

                {isCountryDropdownOpen && (
                  <div className="absolute top-[105%] left-0 w-full z-50 rounded-lg shadow-premium-lg border bg-white dark:bg-slate-950 animate-in slide-in-from-top-2 duration-200">
                    <div className="p-2 border-b">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                        <Input 
                          placeholder="Search countries..." 
                          className="h-9 pl-8 text-sm bg-slate-50/50 dark:bg-slate-900/50 border-none"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    </div>
                    <div className="max-h-[220px] overflow-y-auto p-1 custom-scrollbar">
                      {filteredCountries.length === 0 ? (
                        <p className="text-[10px] text-center py-4 text-muted-foreground">No matches found</p>
                      ) : (
                        filteredCountries.map(country => (
                          <div 
                            key={country}
                            className={`p-2 px-3 text-sm rounded-md cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-900 flex items-center justify-between group ${country === 'Global' ? 'font-bold text-primary border-b border-primary/10 mb-1' : ''}`}
                            onClick={() => toggleCountry(country)}
                          >
                            <span>{country}</span>
                            <div className="w-1 h-1 rounded-full bg-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="deadline" className="text-sm font-semibold">Deadline</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="deadline"
                    type="date"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="application_link" className="text-sm font-semibold">Application Link</Label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="application_link"
                    type="url"
                    placeholder="https://official-portal.com"
                    className="pl-9 bg-white/80 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800"
                    value={formData.application_link}
                    onChange={(e) => setFormData({ ...formData, application_link: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="education_level" className="text-sm font-semibold">Education Level</Label>
                  <select
                    id="education_level"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm outline-none"
                    value={formData.education_level}
                    onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
                  >
                    <option value="">Select Level...</option>
                    <option value="high_school">High School</option>
                    <option value="undergraduate">Undergraduate</option>
                    <option value="graduate">Graduate</option>
                    <option value="postgraduate">Postgraduate</option>
                    <option value="phd">PhD</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="is_fully_funded" className="text-sm font-semibold">Funding Type</Label>
                  <select
                    id="is_fully_funded"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm outline-none"
                    value={formData.is_fully_funded ? "true" : "false"}
                    onChange={(e) => setFormData({ ...formData, is_fully_funded: e.target.value === "true" })}
                  >
                    <option value="false">Partial / Paid</option>
                    <option value="true">Fully Funded</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="amount" className="text-sm font-semibold">Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    className="bg-white/80 dark:bg-slate-950/80"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="currency" className="text-sm font-semibold">Currency</Label>
                  <select
                    id="currency"
                    className="flex h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 px-3 py-2 text-sm outline-none"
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
                <Label htmlFor="max_applicants" className="text-sm font-semibold">Max Applicants</Label>
                <Input
                  id="max_applicants"
                  type="number"
                  placeholder="e.g. 100"
                  className="bg-white/80 dark:bg-slate-950/80"
                  value={formData.max_applicants}
                  onChange={(e) => setFormData({ ...formData, max_applicants: Number(e.target.value) })}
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
            </CardFooter>
          </Card>
        </div>
      </form>
    </div>
  );
}
