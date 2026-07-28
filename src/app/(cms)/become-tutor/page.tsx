"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  GraduationCap, CheckCircle2, Clock, Loader2, ArrowLeft, Send,
  AlertTriangle, Sparkles, BookOpen, MapPin, DollarSign, Globe,
  Sun, Moon, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";

type AppStatus = "none" | "pending" | "approved" | "rejected";

interface AppForm {
  full_name: string;
  phone: string;
  email: string;
  gender: string;
  date_of_birth: string;
  university: string;
  education_level: string;
  field_of_study: string;
  graduation_year: string;
  subjects: string[];
  grade_levels: string[];
  teaching_mode: string;
  country: string;
  city: string;
  area: string;
  gps_latitude: string;
  gps_longitude: string;
  travel_radius_km: string;
  hourly_rate: string;
  currency: string;
  min_session_duration_minutes: string;
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const SUBJECT_OPTIONS = ["Mathematics", "English", "Physics", "Chemistry", "Biology", "History", "Geography", "Economics", "Computer Science", "Accounting", "Business", "Civics"];
const GRADE_OPTIONS = ["6", "7", "8", "9", "10", "11", "12"];
const EDUCATION_LEVELS = [
  { value: "high_school", label: "High School" },
  { value: "diploma", label: "Diploma" },
  { value: "bachelor", label: "Bachelor's Degree" },
  { value: "master", label: "Master's Degree" },
  { value: "phd", label: "PhD" },
  { value: "other", label: "Other" },
];

export default function BecomeTutorPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<AppStatus>("none");
  const [existingApp, setExistingApp] = useState<any>(null);

  const [form, setForm] = useState<AppForm>({
    full_name: "", phone: "", email: "", gender: "", date_of_birth: "",
    university: "", education_level: "", field_of_study: "", graduation_year: "",
    subjects: [], grade_levels: [],
    teaching_mode: "both",
    country: "Ethiopia", city: "", area: "",
    gps_latitude: "", gps_longitude: "",
    travel_radius_km: "10",
    hourly_rate: "", currency: "ETB",
    min_session_duration_minutes: "60",
  });

  const [availability, setAvailability] = useState<{ day: string; start_time: string; end_time: string }[]>([]);

  // Check existing application on mount
  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    const checkStatus = async () => {
      try {
        const res = await fetchApi<any>("/tutor-applications/status");
        if (res?.id) {
          setExistingApp(res);
          setStatus(res.status as AppStatus);
        }
      } catch {
        setStatus("none");
      } finally {
        setLoading(false);
      }
    };
    checkStatus();
  }, [user, router]);

  const updateForm = (field: keyof AppForm, value: any) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const toggleArrayItem = (field: "subjects" | "grade_levels", value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((v) => v !== value)
        : [...prev[field], value],
    }));
  };

  const addAvailabilitySlot = () => {
    setAvailability((prev) => [...prev, { day: "monday", start_time: "09:00", end_time: "17:00" }]);
  };

  const updateAvailabilitySlot = (index: number, field: string, value: string) => {
    setAvailability((prev) => prev.map((slot, i) => i === index ? { ...slot, [field]: value } : slot));
  };

  const removeAvailabilitySlot = (index: number) => {
    setAvailability((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        hourly_rate: form.hourly_rate ? parseFloat(form.hourly_rate) : null,
        travel_radius_km: form.travel_radius_km ? parseInt(form.travel_radius_km) : null,
        min_session_duration_minutes: form.min_session_duration_minutes ? parseInt(form.min_session_duration_minutes) : 60,
        gps_latitude: form.gps_latitude ? parseFloat(form.gps_latitude) : null,
        gps_longitude: form.gps_longitude ? parseFloat(form.gps_longitude) : null,
        graduation_year: form.graduation_year ? parseInt(form.graduation_year) : null,
        subjects: form.subjects,
        grade_levels: form.grade_levels,
        availability: availability.length > 0 ? availability : null,
      };

      await fetchApi("/tutor-applications", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast.success("Application submitted successfully!");
      setStatus("pending");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit application");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-8 px-4">
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  // Show status if already applied
  if (status !== "none") {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="rounded-2xl border-none shadow-lg overflow-hidden">
          <div className={cn("p-8 text-center",
            status === "approved" ? "bg-gradient-to-br from-emerald-500 to-emerald-600" :
            status === "rejected" ? "bg-gradient-to-br from-red-500 to-red-600" :
            "bg-gradient-to-br from-amber-500 to-amber-600"
          )}>
            <div className="inline-flex p-3 rounded-full bg-white/20 mb-4">
              {status === "approved" ? <CheckCircle2 className="h-10 w-10 text-white" /> :
               status === "rejected" ? <AlertTriangle className="h-10 w-10 text-white" /> :
               <Clock className="h-10 w-10 text-white" />}
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">
              {status === "approved" ? "You're a Tutor!" :
               status === "rejected" ? "Application Rejected" :
               "Application Pending"}
            </h2>
            <p className="text-white/80">
              {status === "approved" ? "Your application has been approved. Welcome aboard!" :
               status === "rejected" ? `Reason: ${existingApp?.admin_notes || "No reason provided"}` :
               "Your application is under review. We'll notify you once it's processed."}
            </p>
          </div>
          <CardContent className="p-6 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Submitted</span>
              <span className="font-medium">{new Date(existingApp?.created_at).toLocaleDateString()}</span>
            </div>
            {existingApp?.subjects?.length > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Subjects</span>
                <span className="font-medium">{existingApp.subjects.join(", ")}</span>
              </div>
            )}
            {status === "rejected" && existingApp?.admin_notes && (
              <div className="mt-4 p-3 bg-red-50 rounded-xl">
                <p className="text-xs font-bold text-red-600 uppercase mb-1">Admin Notes</p>
                <p className="text-sm text-red-700">{existingApp.admin_notes}</p>
              </div>
            )}
            <Button variant="outline" className="w-full mt-3 rounded-xl" onClick={() => router.push("/")}>
              Back to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 pb-20">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="h-9 w-9 rounded-lg">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Become a Tutor</h1>
          <p className="text-slate-500 text-sm">Share your knowledge and earn as a tutor</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Information */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <GraduationCap className="h-5 w-5 text-[#594fb6]" /> Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Full Name</Label>
              <Input value={form.full_name} onChange={(e) => updateForm("full_name", e.target.value)}
                placeholder="Your full name" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Phone</Label>
              <Input value={form.phone} onChange={(e) => updateForm("phone", e.target.value)}
                placeholder="+251..." className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Email</Label>
              <Input value={form.email} onChange={(e) => updateForm("email", e.target.value)}
                placeholder="email@example.com" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Gender</Label>
              <Select value={form.gender} onValueChange={(v) => updateForm("gender", v)}>
                <SelectTrigger className="rounded-lg border-slate-200 h-10">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Education */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-5 w-5 text-[#594fb6]" /> Education
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">University / Institution</Label>
              <Input value={form.university} onChange={(e) => updateForm("university", e.target.value)}
                placeholder="University name" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Education Level</Label>
              <Select value={form.education_level} onValueChange={(v) => updateForm("education_level", v)}>
                <SelectTrigger className="rounded-lg border-slate-200 h-10">
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {EDUCATION_LEVELS.map((l) => (
                    <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Field of Study</Label>
              <Input value={form.field_of_study} onChange={(e) => updateForm("field_of_study", e.target.value)}
                placeholder="e.g. Mathematics" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Graduation Year</Label>
              <Input value={form.graduation_year} onChange={(e) => updateForm("graduation_year", e.target.value)}
                placeholder="e.g. 2024" className="rounded-lg border-slate-200 h-10" type="number" />
            </div>
          </CardContent>
        </Card>

        {/* Teaching Subjects & Grades */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-5 w-5 text-[#594fb6]" /> Teaching Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs font-bold text-slate-700 mb-2 block">Subjects You Can Teach</Label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_OPTIONS.map((subject) => (
                  <button key={subject} type="button" onClick={() => toggleArrayItem("subjects", subject)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-lg border transition-all",
                      form.subjects.includes(subject)
                        ? "bg-[#594fb6] text-white border-[#594fb6]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#594fb6]/30"
                    )}>
                    {subject}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700 mb-2 block">Grade Levels</Label>
              <div className="flex flex-wrap gap-2">
                {GRADE_OPTIONS.map((grade) => (
                  <button key={grade} type="button" onClick={() => toggleArrayItem("grade_levels", grade)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-lg border transition-all",
                      form.grade_levels.includes(grade)
                        ? "bg-[#594fb6] text-white border-[#594fb6]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#594fb6]/30"
                    )}>
                    Grade {grade}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Teaching Mode</Label>
              <Select value={form.teaching_mode} onValueChange={(v) => updateForm("teaching_mode", v)}>
                <SelectTrigger className="rounded-lg border-slate-200 h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="physical">Physical</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        {(form.teaching_mode === "physical" || form.teaching_mode === "both") && (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <MapPin className="h-5 w-5 text-[#594fb6]" /> Teaching Location
              </CardTitle>
              <CardDescription>Where will you offer physical tutoring?</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Country</Label>
                <Input value={form.country} onChange={(e) => updateForm("country", e.target.value)}
                  className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">City</Label>
                <Input value={form.city} onChange={(e) => updateForm("city", e.target.value)}
                  placeholder="e.g. Addis Ababa" className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Area</Label>
                <Input value={form.area} onChange={(e) => updateForm("area", e.target.value)}
                  placeholder="e.g. Bole" className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Travel Radius (km)</Label>
                <Input value={form.travel_radius_km} onChange={(e) => updateForm("travel_radius_km", e.target.value)}
                  type="number" className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">GPS Latitude</Label>
                <Input value={form.gps_latitude} onChange={(e) => updateForm("gps_latitude", e.target.value)}
                  placeholder="e.g. 9.0245" className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">GPS Longitude</Label>
                <Input value={form.gps_longitude} onChange={(e) => updateForm("gps_longitude", e.target.value)}
                  placeholder="e.g. 38.7468" className="rounded-lg border-slate-200 h-10" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Availability */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Clock className="h-5 w-5 text-[#594fb6]" /> Availability
              </CardTitle>
              <CardDescription>When are you available to teach?</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addAvailabilitySlot}
              className="rounded-lg border-slate-200 h-8 text-xs font-bold">
              + Add Slot
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {availability.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No availability slots added yet. Click "Add Slot" to add your available times.</p>
            ) : (
              availability.map((slot, i) => (
                <div key={i} className="flex items-center gap-2 p-3 rounded-xl bg-slate-50">
                  <Select value={slot.day} onValueChange={(v) => updateAvailabilitySlot(i, "day", v)}>
                    <SelectTrigger className="w-32 h-9 rounded-lg border-slate-200 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DAYS.map((d) => (
                        <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input type="time" value={slot.start_time}
                    onChange={(e) => updateAvailabilitySlot(i, "start_time", e.target.value)}
                    className="w-24 h-9 rounded-lg border-slate-200 text-xs" />
                  <span className="text-xs text-slate-400">to</span>
                  <Input type="time" value={slot.end_time}
                    onChange={(e) => updateAvailabilitySlot(i, "end_time", e.target.value)}
                    className="w-24 h-9 rounded-lg border-slate-200 text-xs" />
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-red-400 hover:text-red-600 ml-auto"
                    onClick={() => removeAvailabilitySlot(i)}>
                    <span className="text-lg">&times;</span>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Pricing */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <DollarSign className="h-5 w-5 text-[#594fb6]" /> Pricing
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Hourly Rate</Label>
              <Input value={form.hourly_rate} onChange={(e) => updateForm("hourly_rate", e.target.value)}
                type="number" placeholder="e.g. 500" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Currency</Label>
              <Select value={form.currency} onValueChange={(v) => updateForm("currency", v)}>
                <SelectTrigger className="rounded-lg border-slate-200 h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ETB">ETB</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Min Session (minutes)</Label>
              <Input value={form.min_session_duration_minutes}
                onChange={(e) => updateForm("min_session_duration_minutes", e.target.value)}
                type="number" className="rounded-lg border-slate-200 h-10" />
            </div>
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Sparkles className="h-4 w-4 text-[#594fb6]" />
            Your application will be reviewed by our team
          </div>
          <Button type="submit" disabled={submitting || form.subjects.length === 0}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-xl h-11 px-8 font-bold shadow-lg shadow-[#594fb6]/20 border-none">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            Submit Application
          </Button>
        </div>
      </form>
    </div>
  );
}
