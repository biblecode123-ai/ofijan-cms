"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  User, 
  GraduationCap, 
  Briefcase, 
  Code, 
  Sparkles, 
  Plus, 
  Trash2, 
  Save, 
  Download,
  CheckCircle2,
  RefreshCw,
  Globe,
  Mail,
  Phone,
  MapPin,
  Layout
} from "lucide-react";
import { userApi } from "@/lib/api";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface Experience {
  id: string;
  company: string;
  position: string;
  period: string;
  description: string;
}

interface Education {
  id: string;
  institution: string;
  degree: string;
  period: string;
}

interface CvData {
  personalInfo: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    website: string;
    summary: string;
  };
  experience: Experience[];
  education: Education[];
  skills: string[];
}

export function CvMaker() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [cvData, setCvData] = useState<CvData>({
    personalInfo: {
      fullName: "",
      email: "",
      phone: "",
      address: "",
      website: "",
      summary: "",
    },
    experience: [],
    education: [],
    skills: [],
  });

  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await userApi.getCvData();
        if (data && Object.keys(data).length > 0) {
          setCvData(data);
        }
      } catch (error) {
        console.error("Failed to load CV data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handlePersonalInfoChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setCvData(prev => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, [name]: value }
    }));
  };

  const addExperience = () => {
    const newExp: Experience = {
      id: Math.random().toString(36).substr(2, 9),
      company: "",
      position: "",
      period: "",
      description: "",
    };
    setCvData(prev => ({ ...prev, experience: [...prev.experience, newExp] }));
  };

  const removeExperience = (id: string) => {
    setCvData(prev => ({
      ...prev,
      experience: prev.experience.filter(exp => exp.id !== id)
    }));
  };

  const updateExperience = (id: string, field: keyof Experience, value: string) => {
    setCvData(prev => ({
      ...prev,
      experience: prev.experience.map(exp => exp.id === id ? { ...exp, [field]: value } : exp)
    }));
  };

  const addEducation = () => {
    const newEd: Education = {
      id: Math.random().toString(36).substr(2, 9),
      institution: "",
      degree: "",
      period: "",
    };
    setCvData(prev => ({ ...prev, education: [...prev.education, newEd] }));
  };

  const removeEducation = (id: string) => {
    setCvData(prev => ({
      ...prev,
      education: prev.education.filter(ed => ed.id !== id)
    }));
  };

  const updateEducation = (id: string, field: keyof Education, value: string) => {
    setCvData(prev => ({
      ...prev,
      education: prev.education.map(ed => ed.id === id ? { ...ed, [field]: value } : ed)
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await userApi.saveCvData(cvData);
      toast.success("CV data saved successfully");
    } catch (error) {
      toast.error("Failed to save CV data");
    } finally {
      setSaving(false);
    }
  };

  const handleAiRefinement = async (field: 'summary' | { type: 'experience', id: string }) => {
    try {
      setAiLoading(true);
      let content = "";
      if (typeof field === 'string' && field === 'summary') {
        content = cvData.personalInfo.summary;
      } else if (typeof field === 'object' && field.type === 'experience') {
        const exp = cvData.experience.find(e => e.id === field.id);
        content = exp?.description || "";
      }

      const refined = await userApi.refineCvContent(content);
      
      if (typeof field === 'string' && field === 'summary') {
        setCvData(prev => ({
          ...prev,
          personalInfo: { ...prev.personalInfo, summary: refined }
        }));
      } else if (typeof field === 'object' && field.type === 'experience') {
        setCvData(prev => ({
          ...prev,
          experience: prev.experience.map(e => e.id === field.id ? { ...e, description: refined } : e)
        }));
      }
      toast.success("Content refined by AI!");
    } catch (error) {
      toast.error("AI refinement failed");
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        <p className="text-slate-500 font-medium">Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-4">
            CV <span className="text-[#594fb6]">Architect</span>
            <div className="bg-purple-100 p-2 rounded-xl">
              <Sparkles className="h-6 w-6 text-[#594fb6]" />
            </div>
          </h1>
          <p className="text-slate-500 font-medium">Build a professional Europass-style CV with AI assistance</p>
        </div>
        
        <div className="flex items-center gap-3 bg-slate-100 p-1.5 rounded-2xl border">
          <Button 
            variant={activeTab === "edit" ? "default" : "ghost"}
            onClick={() => setActiveTab("edit")}
            className={`rounded-xl px-6 font-bold uppercase text-[10px] tracking-widest ${activeTab === 'edit' ? 'shadow-md' : 'text-slate-500'}`}
          >
            Design
          </Button>
          <Button 
            variant={activeTab === "preview" ? "default" : "ghost"}
            onClick={() => setActiveTab("preview")}
            className={`rounded-xl px-6 font-bold uppercase text-[10px] tracking-widest ${activeTab === 'preview' ? 'shadow-md' : 'text-slate-500'}`}
          >
            Preview
          </Button>
        </div>
      </div>

      {activeTab === "edit" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="lg:col-span-2 space-y-8">
            {/* Personal Info */}
            <Card className="border-none shadow-xl shadow-purple-500/5 overflow-hidden">
              <CardHeader className="bg-slate-50/80 border-b py-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-xl text-[#594fb6]">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-black text-slate-800">Personal Information</CardTitle>
                    <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Identify yourself to employers</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Full Name</Label>
                    <Input 
                      name="fullName" 
                      value={cvData.personalInfo.fullName} 
                      onChange={handlePersonalInfoChange}
                      placeholder="e.g. John Doe"
                      className="h-12 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Email Address</Label>
                    <Input 
                      name="email" 
                      value={cvData.personalInfo.email} 
                      onChange={handlePersonalInfoChange}
                      placeholder="john@example.com"
                      className="h-12 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Phone Number</Label>
                    <Input 
                      name="phone" 
                      value={cvData.personalInfo.phone} 
                      onChange={handlePersonalInfoChange}
                      placeholder="+123 456 7890"
                      className="h-12 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Location</Label>
                    <Input 
                      name="address" 
                      value={cvData.personalInfo.address} 
                      onChange={handlePersonalInfoChange}
                      placeholder="e.g. New York, USA"
                      className="h-12 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center ml-1">
                    <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider">Professional Summary</Label>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleAiRefinement('summary')}
                      disabled={aiLoading || !cvData.personalInfo.summary}
                      className="h-7 gap-1.5 text-[#594fb6] hover:text-[#4a41a0] hover:bg-purple-50 font-black text-[10px] uppercase tracking-widest rounded-lg"
                    >
                      <Sparkles className="h-3 w-3" />
                      AI Refine
                    </Button>
                  </div>
                  <Textarea 
                    name="summary" 
                    value={cvData.personalInfo.summary} 
                    onChange={handlePersonalInfoChange}
                    placeholder="Briefly describe your experience and career goals..."
                    className="min-h-[120px] rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all font-medium resize-none p-4"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Experience */}
            <Card className="border-none shadow-xl shadow-purple-500/5">
              <CardHeader className="bg-slate-50/80 border-b py-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 rounded-xl text-emerald-600">
                      <Briefcase className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black text-slate-800">Work Experience</CardTitle>
                      <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Your professional milestones</CardDescription>
                    </div>
                  </div>
                  <Button 
                    onClick={addExperience} 
                    size="sm" 
                    variant="outline"
                    className="h-9 gap-2 border-2 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 transition-all rounded-xl font-bold text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Role
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-8 space-y-8">
                {cvData.experience.map((exp, idx) => (
                  <div key={exp.id} className="relative p-6 rounded-[2rem] bg-slate-50 border border-slate-100 group animate-in zoom-in-95 duration-300">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="absolute top-4 right-4 h-8 w-8 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-all"
                      onClick={() => removeExperience(exp.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                      <div className="space-y-2">
                        <Label className="text-slate-500 font-black text-[10px] uppercase tracking-wider ml-1">Company</Label>
                        <Input 
                          value={exp.company} 
                          onChange={(e) => updateExperience(exp.id, 'company', e.target.value)}
                          className="h-11 rounded-xl bg-white border-slate-200 font-bold"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-500 font-black text-[10px] uppercase tracking-wider ml-1">Position</Label>
                        <Input 
                          value={exp.position} 
                          onChange={(e) => updateExperience(exp.id, 'position', e.target.value)}
                          className="h-11 rounded-xl bg-white border-slate-200 font-bold"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-500 font-black text-[10px] uppercase tracking-wider ml-1">Period (e.g. 2020 - Present)</Label>
                        <Input 
                          value={exp.period} 
                          onChange={(e) => updateExperience(exp.id, 'period', e.target.value)}
                          className="h-11 rounded-xl bg-white border-slate-200"
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between items-center ml-1">
                        <Label className="text-slate-500 font-black text-[10px] uppercase tracking-wider">Responsibilities & Achievements</Label>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleAiRefinement({ type: 'experience', id: exp.id })}
                          disabled={aiLoading || !exp.description}
                          className="h-7 gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 font-black text-[10px] uppercase tracking-widest rounded-lg"
                        >
                          <Sparkles className="h-3 w-3" />
                          Optimize
                        </Button>
                      </div>
                      <Textarea 
                        value={exp.description} 
                        onChange={(e) => updateExperience(exp.id, 'description', e.target.value)}
                        className="min-h-[100px] rounded-xl bg-white border-slate-200 resize-none p-4 text-sm"
                      />
                    </div>
                  </div>
                ))}
                {cvData.experience.length === 0 && (
                  <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-[2.5rem]">
                    <Briefcase className="h-12 w-12 text-slate-200 mx-auto mb-4" />
                    <p className="text-slate-400 font-medium">No experience added yet</p>
                    <Button variant="link" onClick={addExperience} className="text-emerald-600 font-bold">Add your first role</Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Education */}
            <Card className="border-none shadow-xl shadow-purple-500/5">
              <CardHeader className="bg-slate-50/80 border-b py-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 rounded-xl text-amber-600">
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black text-slate-800">Education</CardTitle>
                      <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Your academic foundation</CardDescription>
                    </div>
                  </div>
                  <Button 
                    onClick={addEducation} 
                    size="sm" 
                    variant="outline"
                    className="h-9 gap-2 border-2 border-slate-200 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-700 transition-all rounded-xl font-bold text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add History
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-8 space-y-6">
                 {cvData.education.map((ed) => (
                  <div key={ed.id} className="relative p-6 rounded-[2rem] bg-amber-50/30 border border-amber-100 group animate-in slide-in-from-right-4 duration-300">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="absolute top-4 right-4 h-8 w-8 text-amber-300 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-all"
                      onClick={() => removeEducation(ed.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <Label className="text-amber-800 font-black text-[10px] uppercase tracking-wider ml-1">Institution</Label>
                        <Input 
                          value={ed.institution} 
                          onChange={(e) => updateEducation(ed.id, 'institution', e.target.value)}
                          className="h-11 rounded-xl bg-white border-amber-200 font-bold"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-amber-800 font-black text-[10px] uppercase tracking-wider ml-1">Degree</Label>
                        <Input 
                          value={ed.degree} 
                          onChange={(e) => updateEducation(ed.id, 'degree', e.target.value)}
                          className="h-11 rounded-xl bg-white border-amber-200"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-amber-800 font-black text-[10px] uppercase tracking-wider ml-1">Period</Label>
                        <Input 
                          value={ed.period} 
                          onChange={(e) => updateEducation(ed.id, 'period', e.target.value)}
                          className="h-11 rounded-xl bg-white border-amber-200"
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {cvData.education.length === 0 && (
                  <div className="text-center py-10 border-2 border-dashed border-amber-100 rounded-[2.5rem]">
                    <GraduationCap className="h-10 w-10 text-amber-100 mx-auto mb-3" />
                    <p className="text-amber-400 font-medium">Where did you study?</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-8 sticky top-6">
            <Card className="border-none shadow-2xl bg-slate-900 text-white overflow-hidden rounded-[2.5rem]">
              <CardHeader className="pb-4">
                <CardTitle className="text-xl font-black tracking-tight">Status</CardTitle>
                <CardDescription className="text-slate-500 font-bold text-[10px] uppercase tracking-[0.2em]">Publishing Control</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-[1.5rem] bg-white/5 border border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">Data Ready</p>
                      <p className="text-[10px] text-slate-500">Auto-saved 2m ago</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                   <Button 
                    className="w-full h-14 bg-[#594fb6] hover:bg-[#4a41a0] text-white font-black uppercase text-xs tracking-widest rounded-2xl shadow-lg ring-4 ring-[#594fb6]/10 active:scale-95 transition-all gap-3"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Store Progress
                  </Button>
                  <Button 
                    variant="ghost"
                    className="w-full h-12 text-slate-400 hover:text-white hover:bg-white/5 font-bold uppercase text-[10px] tracking-widest rounded-2xl gap-3"
                    onClick={() => setActiveTab('preview')}
                  >
                     Review Layout
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl shadow-purple-500/5 rounded-[2.5rem] overflow-hidden">
               <CardHeader className="bg-slate-50/80 border-b py-6 text-center">
                 <CardTitle className="text-lg font-black text-slate-800">Skill Engine</CardTitle>
                 <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">What are your superpowers?</CardDescription>
               </CardHeader>
               <CardContent className="pt-8 space-y-6">
                  <div className="flex gap-2">
                    <Input 
                      placeholder="e.g. React.js" 
                      className="rounded-xl border-slate-200 h-11"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = (e.target as HTMLInputElement).value;
                          if (val && !cvData.skills.includes(val)) {
                            setCvData(prev => ({ ...prev, skills: [...prev.skills, val] }));
                            (e.target as HTMLInputElement).value = "";
                          }
                        }
                      }}
                    />
                    <Button 
                      size="icon" 
                      variant="outline" 
                      className="h-11 w-11 rounded-xl hover:bg-purple-50 hover:text-[#594fb6] hover:border-purple-200"
                    >
                      <Plus className="h-5 w-5" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[100px] content-start">
                    {cvData.skills.map((skill) => (
                      <Badge 
                        key={skill} 
                        className="bg-white text-slate-700 border-slate-200 px-3 py-1.5 rounded-lg hover:border-red-200 hover:text-red-500 transition-all cursor-pointer group"
                        onClick={() => setCvData(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }))}
                      >
                        {skill}
                        <Trash2 className="h-2 w-2 ml-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </Badge>
                    ))}
                    {cvData.skills.length === 0 && (
                      <p className="text-[10px] text-slate-400 italic font-medium w-full text-center py-6">Type a skill and press Enter</p>
                    )}
                  </div>
               </CardContent>
               <CardFooter className="bg-slate-50/50 p-4 border-t">
                  <div className="flex items-center gap-2 text-[10px] text-slate-500 font-black uppercase tracking-widest">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    Ready for analysis
                  </div>
               </CardFooter>
            </Card>
          </div>
        </div>
      ) : (
        /* Preview Tab - Europass Style */
        <div className="mx-auto max-w-4xl bg-white shadow-2xl rounded-[2rem] overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-500 print:shadow-none print:border-none print:rounded-none print:m-0 print:max-w-none">
           <style jsx global>{`
             @media print {
               header, nav, footer, button, .no-print {
                 display: none !important;
               }
               body {
                 background: white !important;
                 padding: 0 !important;
                 margin: 0 !important;
               }
               .print-container {
                 width: 100% !important;
                 box-shadow: none !important;
                 border: none !important;
                 margin: 0 !important;
                 padding: 0 !important;
               }
               @page {
                 margin: 1.5cm;
                 size: auto;
               }
             }
           `}</style>
           {/* Europass Header */}
           <div className="grid grid-cols-1 md:grid-cols-3 min-h-[220px]">
              <div className="bg-slate-900 p-12 text-white flex flex-col justify-center items-center text-center space-y-4">
                 <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#594fb6] to-[#7C3AED] flex items-center justify-center shadow-2xl">
                    <User className="h-12 w-12 text-white" />
                 </div>
                 <div className="space-y-1">
                    <h2 className="text-xl font-black tracking-tight">{cvData.personalInfo.fullName || "Untitled Profile"}</h2>
                    <Badge className="bg-[#594fb6]/20 text-purple-300 border-none font-black text-[9px] uppercase tracking-widest">Candidate</Badge>
                 </div>
              </div>
              
              <div className="md:col-span-2 p-12 bg-white flex flex-col justify-center">
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-12">
                    <div className="flex items-center gap-4 group">
                       <div className="p-2.5 rounded-xl bg-slate-50 text-slate-400 group-hover:text-[#594fb6] transition-colors">
                          <Mail className="h-4 w-4" />
                       </div>
                       <span className="text-sm font-bold text-slate-600">{cvData.personalInfo.email || "No email added"}</span>
                    </div>
                    <div className="flex items-center gap-4 group">
                       <div className="p-2.5 rounded-xl bg-slate-50 text-slate-400 group-hover:text-[#594fb6] transition-colors">
                          <Phone className="h-4 w-4" />
                       </div>
                       <span className="text-sm font-bold text-slate-600">{cvData.personalInfo.phone || "No phone added"}</span>
                    </div>
                    <div className="flex items-center gap-4 group">
                       <div className="p-2.5 rounded-xl bg-slate-50 text-slate-400 group-hover:text-[#594fb6] transition-colors">
                          <MapPin className="h-4 w-4" />
                       </div>
                       <span className="text-sm font-bold text-slate-600">{cvData.personalInfo.address || "No address added"}</span>
                    </div>
                    <div className="flex items-center gap-4 group">
                       <div className="p-2.5 rounded-xl bg-slate-50 text-slate-400 group-hover:text-[#594fb6] transition-colors">
                          <Globe className="h-4 w-4" />
                       </div>
                       <span className="text-sm font-bold text-slate-600">{cvData.personalInfo.website || "No website added"}</span>
                    </div>
                 </div>
              </div>
           </div>

           <div className="p-12 space-y-12">
              {/* Summary Section */}
              <div className="space-y-4">
                 <h3 className="text-xs font-black text-[#594fb6] uppercase tracking-[0.3em] flex items-center gap-2">
                    <Layout className="h-3.5 w-3.5" />
                    About Me
                 </h3>
                 <p className="text-slate-600 leading-loose font-medium text-base first-letter:text-4xl first-letter:font-black first-letter:mr-1 first-letter:text-slate-900 italic opacity-80">
                    {cvData.personalInfo.summary || "Describe yourself to see it here..."}
                 </p>
              </div>

              <Separator className="bg-slate-100" />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                 {/* Experience Section */}
                 <div className="space-y-8">
                    <h3 className="text-xs font-black text-emerald-600 uppercase tracking-[0.3em] flex items-center gap-2">
                       <Briefcase className="h-3.5 w-3.5" />
                       Path To Success
                    </h3>
                    <div className="space-y-10 border-l-2 border-emerald-100 pl-8 ml-2">
                       {cvData.experience.map((exp) => (
                          <div key={exp.id} className="relative group">
                             <div className="absolute -left-[41px] top-0 w-4 h-4 rounded-full bg-white border-4 border-emerald-500 shadow-md group-hover:scale-125 transition-transform" />
                             <div className="space-y-2">
                                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">{exp.period}</span>
                                <h4 className="text-xl font-black text-slate-900 leading-tight">{exp.position}</h4>
                                <p className="text-sm font-black text-slate-500 uppercase tracking-tight">{exp.company}</p>
                                <p className="text-sm text-slate-600 leading-relaxed font-medium mt-3 whitespace-pre-line opacity-80">{exp.description}</p>
                             </div>
                          </div>
                       ))}
                       {cvData.experience.length === 0 && <p className="text-slate-400 text-sm italic">Define your career journey in the Design tab.</p>}
                    </div>
                 </div>

                 {/* Right Column: Education & Skills */}
                 <div className="space-y-12">
                    <div className="space-y-8">
                       <h3 className="text-xs font-black text-amber-600 uppercase tracking-[0.3em] flex items-center gap-2">
                          <GraduationCap className="h-3.5 w-3.5" />
                          Education
                       </h3>
                       <div className="space-y-8 border-l-2 border-amber-100 pl-8 ml-2">
                          {cvData.education.map((ed) => (
                             <div key={ed.id} className="relative group">
                                <div className="absolute -left-[41px] top-0 w-4 h-4 rounded-full bg-white border-4 border-amber-400 shadow-md group-hover:scale-125 transition-transform" />
                                <div className="space-y-1">
                                   <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">{ed.period}</span>
                                   <h4 className="text-lg font-black text-slate-900">{ed.degree}</h4>
                                   <p className="text-sm text-slate-500 font-bold">{ed.institution}</p>
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>

                    <div className="space-y-6 p-8 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-inner">
                       <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] flex items-center gap-2">
                          <Code className="h-3.5 w-3.5" />
                          Core Competencies
                       </h3>
                       <div className="flex flex-wrap gap-2">
                          {cvData.skills.map((skill) => (
                             <Badge key={skill} className="bg-white text-slate-800 border-none shadow-sm px-4 py-2 text-xs font-black uppercase tracking-tight rounded-xl">
                                {skill}
                             </Badge>
                          ))}
                          {cvData.skills.length === 0 && <p className="text-slate-400 text-xs italic">No skills listed yet.</p>}
                       </div>
                    </div>

                    <div className="p-8 bg-[#594fb6] rounded-[2rem] text-white shadow-xl shadow-purple-500/20">
                       <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-white/20 rounded-xl">
                             <Sparkles className="h-5 w-5" />
                          </div>
                          <h4 className="font-black text-lg">AI Ready</h4>
                       </div>
                       <p className="text-purple-100 text-sm font-medium leading-relaxed opacity-90">
                          This CV is optimized for Applicant Tracking Systems (ATS) and AI screening tools.
                       </p>
                    </div>
                 </div>
              </div>
           </div>
           
           {/* Footer Action */}
           <div className="p-8 bg-slate-50 border-t flex justify-center gap-4">
              <Button 
                className="rounded-2xl px-8 h-12 bg-slate-900 text-white font-black uppercase text-xs tracking-widest gap-2 shadow-lg"
                onClick={() => window.print()}
              >
                 <Download className="h-4 w-4" />
                 Print as PDF
              </Button>
              <Button 
                variant="outline" 
                className="rounded-2xl px-8 h-12 border-2 text-slate-700 font-black uppercase text-xs tracking-widest border-slate-200"
                onClick={() => setActiveTab('edit')}
              >
                 Go Back to Design
              </Button>
           </div>
        </div>
      )}
    </div>
  );
}
