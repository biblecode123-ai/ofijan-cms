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
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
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
  ChevronDown,
  ChevronRight,
  GraduationCap
} from "lucide-react";
import { cn } from "@/lib/utils";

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
      toast.error("User not authenticated.");
      return;
    }
    if (!formData.title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!formData.deadline) {
      toast.error("Deadline is required");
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
      toast.success("Scholarship published!");
      router.push("/admin/scholarships");
    } catch (err: any) {
      toast.error(err.message || "Failed to publish");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => router.push("/admin/scholarships")}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <GraduationCap className="h-3 w-3" />
              Content Management
              <ChevronRight className="h-3 w-3" />
              Scholarships
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              Publish Opportunity
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                onClick={() => router.push("/admin/scholarships")}
                className="rounded-2xl border-slate-200 dark:border-slate-800"
            >
                Cancel
            </Button>
            <Button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
            >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                Publish Access
            </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Info className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">General Information</CardTitle>
              </div>
              <CardDescription className="text-slate-500 dark:text-slate-400">Specify the core details of the scholarship opportunity.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Opportunity Title</Label>
                <Input
                  id="title"
                  placeholder="e.g. AAU Full Undergraduate Excellence Scholarship"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              <div className="grid gap-3">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Comprehensive Description</Label>
                <Textarea
                  id="description"
                  placeholder="Tell students what makes this opportunity special..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 resize-none transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid gap-3">
                  <Label htmlFor="study_field" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Field of Study</Label>
                  <Input
                    id="study_field"
                    placeholder="All, Engineering, etc."
                    value={formData.study_field}
                    onChange={(e) => setFormData({ ...formData, study_field: e.target.value })}
                    className="rounded-xl h-12 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="scholarship_type" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Type</Label>
                  <select
                    id="scholarship_type"
                    className="flex h-12 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    value={formData.scholarship_type_id}
                    onChange={(e) => setFormData({ ...formData, scholarship_type_id: e.target.value })}
                  >
                    {scholarshipTypes.map(type => (
                      <option key={type.id} value={type.id} className="dark:bg-slate-900">{type.type_name || type.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                <div className="grid gap-3">
                  <Label htmlFor="requirements" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Requirements</Label>
                  <Textarea
                    id="requirements"
                    placeholder="GPA > 3.5, etc."
                    value={formData.requirements}
                    onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                    className="rounded-xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 resize-none h-32"
                  />
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="benefits" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Scholarship Benefits</Label>
                  <Textarea
                    id="benefits"
                    placeholder="Monthly allowance, Books..."
                    value={formData.benefits}
                    onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
                    className="rounded-xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 resize-none h-32"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Media Card */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Upload className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Visual Assets</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8">
               <div 
                className="border-2 border-dashed border-indigo-200 dark:border-indigo-900/50 rounded-[2.5rem] p-12 text-center hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all cursor-pointer group"
                onClick={() => fileInputRef.current?.click()}
              >
                <input type="file" ref={fileInputRef} className="hidden" multiple accept="image/*" onChange={handleFileSelect} />
                <div className="bg-indigo-100 dark:bg-indigo-900/30 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-200/50">
                  <Plus className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200">Drop promotional images</h3>
                <p className="text-sm text-slate-500 mt-2">Maximum 5MB per file. PNG, JPG or WebP.</p>
              </div>

              {previews.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
                  {previews.map((preview, index) => (
                    <div key={index} className="relative group aspect-video rounded-2xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-xl">
                      <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                        className="absolute top-2 right-2 bg-red-500 text-white rounded-xl p-2 opacity-0 group-hover:opacity-100 transition-all hover:scale-110 shadow-lg"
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

        {/* Settings Sidebar */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden sticky top-8">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <CheckCircle2 className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Logistics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              {/* Target Countries */}
              <div className="grid gap-3 relative" ref={countryDropdownRef}>
                <Label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Target Countries</Label>
                <div 
                  className="min-h-[56px] p-3 flex flex-wrap gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 cursor-pointer transition-all hover:border-indigo-400 group"
                  onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                >
                  {selectedCountries.length === 0 ? (
                    <div className="flex items-center gap-3 text-slate-400 ml-1">
                      <Globe className="h-5 w-5 opacity-50" />
                      <span className="text-sm">Select regions...</span>
                    </div>
                  ) : (
                    selectedCountries.map(country => (
                      <Badge key={country} className="rounded-xl flex items-center gap-2 py-1.5 px-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200/50 border shadow-sm">
                        {country}
                        <X className="h-3 w-3 cursor-pointer hover:text-red-500" onClick={(e) => { e.stopPropagation(); removeCountry(country); }} />
                      </Badge>
                    ))
                  )}
                  <div className="ml-auto my-auto pr-1">
                    <ChevronDown className={cn("h-5 w-5 text-slate-400 transition-transform", isCountryDropdownOpen && "rotate-180")} />
                  </div>
                </div>

                {isCountryDropdownOpen && (
                  <div className="absolute top-[110%] left-0 w-full z-50 rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-4 animate-in zoom-in-95 duration-200">
                    <div className="relative mb-4">
                        <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                        <Input 
                          placeholder="Search countries..." 
                          className="h-11 pl-11 rounded-xl bg-slate-50/50 dark:bg-slate-800/50 border-none"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                    <div className="max-h-[280px] overflow-y-auto px-1 space-y-1 custom-scrollbar">
                        {filteredCountries.map(country => (
                            <div 
                              key={country}
                              className={cn(
                                "p-3 px-4 text-sm rounded-xl cursor-pointer transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/30 flex items-center justify-between",
                                country === 'Global' && "bg-indigo-50/50 dark:bg-indigo-900/20 font-bold text-indigo-600"
                              )}
                              onClick={() => toggleCountry(country)}
                            >
                                {country}
                            </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-3">
                <Label htmlFor="deadline" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Deadline Date</Label>
                <div className="relative">
                  <Calendar className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                  <Input
                    id="deadline"
                    type="date"
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 pl-12 text-lg focus:ring-indigo-500"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500 uppercase ml-1">Level</Label>
                        <select
                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                            value={formData.education_level}
                            onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
                        >
                            <option value="">Select...</option>
                            <option value="undergraduate">Undergraduate</option>
                            <option value="graduate">Graduate</option>
                            <option value="phd">PhD</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500 uppercase ml-1">Funding</Label>
                        <select
                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                            value={formData.is_fully_funded ? "true" : "false"}
                            onChange={(e) => setFormData({ ...formData, is_fully_funded: e.target.value === "true" })}
                        >
                            <option value="false">Partial</option>
                            <option value="true">Fully Funded</option>
                        </select>
                    </div>
                  </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500 uppercase ml-1">Amount</Label>
                        <Input
                            type="number"
                            className="h-11 rounded-xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 font-mono"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500 uppercase ml-1">Currency</Label>
                        <select
                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-3 py-2 text-sm"
                            value={formData.currency}
                            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                        >
                            <option value="USD">USD</option>
                            <option value="ETB">ETB</option>
                        </select>
                    </div>
              </div>

              <div className="pt-8">
                <Button 
                    className="w-full h-14 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-500/25 border-none font-bold text-lg"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                >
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
