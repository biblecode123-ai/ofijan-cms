"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Search, Send, Loader2, MapPin, Clock, DollarSign, BookOpen,
  GraduationCap, Sparkles, CheckCircle2, Users, Star, Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchApi } from "@/lib/api";

const SUBJECTS = ["Mathematics", "English", "Physics", "Chemistry", "Biology", "History", "Geography", "Economics", "Computer Science", "Accounting", "Business"];
const GRADE_LEVELS = [
  { value: "6", label: "Grade 6" }, { value: "7", label: "Grade 7" }, { value: "8", label: "Grade 8" },
  { value: "9", label: "Grade 9" }, { value: "10", label: "Grade 10" }, { value: "11", label: "Grade 11" }, { value: "12", label: "Grade 12" },
];
const LEARNING_GOALS = [
  { value: "entrance_exam", label: "Entrance Exam" },
  { value: "exit_exam", label: "Exit Exam" },
  { value: "coe", label: "COE" },
  { value: "school_exam", label: "School Exam" },
  { value: "university_course", label: "University Course" },
  { value: "other", label: "Other" },
];
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

interface RequestForm {
  requester_full_name: string;
  requester_phone: string;
  requester_email: string;
  subject: string;
  grade_level: string;
  learning_goal: string;
  learning_goal_other: string;
  teaching_mode: string;
  country: string;
  city: string;
  area: string;
  address: string;
  gps_latitude: string;
  gps_longitude: string;
  preferred_days: string[];
  preferred_start_time: string;
  preferred_end_time: string;
  hours_per_week: string;
  min_budget_hour: string;
  max_budget_hour: string;
  additional_notes: string;
}

interface RecommendedTutor {
  tutor_profile_id: number;
  overall_score: number;
  subject_match_score: number;
  distance_km: number | null;
  hourly_rate: number;
  tutor_rating: number;
  years_experience: number;
  tutor: {
    id: number;
    bio: string;
    teaching_mode: string;
    hourly_rate: number;
    average_rating: number;
    city: string;
    user: { name: string; avatar: string | null };
    subjects: string[];
  } | null;
}

export default function FindTutorPage() {
  const [step, setStep] = useState<"form" | "results">("form");
  const [submitting, setSubmitting] = useState(false);
  const [requestResult, setRequestResult] = useState<any>(null);
  const [selectedTutors, setSelectedTutors] = useState<number[]>([]);

  const [form, setForm] = useState<RequestForm>({
    requester_full_name: "", requester_phone: "", requester_email: "",
    subject: "", grade_level: "", learning_goal: "", learning_goal_other: "",
    teaching_mode: "both",
    country: "Ethiopia", city: "", area: "", address: "",
    gps_latitude: "", gps_longitude: "",
    preferred_days: [], preferred_start_time: "", preferred_end_time: "",
    hours_per_week: "", min_budget_hour: "", max_budget_hour: "",
    additional_notes: "",
  });

  const updateForm = (field: keyof RequestForm, value: any) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const toggleDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      preferred_days: prev.preferred_days.includes(day)
        ? prev.preferred_days.filter((d) => d !== day)
        : [...prev.preferred_days, day],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        hours_per_week: form.hours_per_week ? parseInt(form.hours_per_week) : null,
        min_budget_hour: form.min_budget_hour ? parseFloat(form.min_budget_hour) : null,
        max_budget_hour: form.max_budget_hour ? parseFloat(form.max_budget_hour) : null,
        gps_latitude: form.gps_latitude ? parseFloat(form.gps_latitude) : null,
        gps_longitude: form.gps_longitude ? parseFloat(form.gps_longitude) : null,
        preferred_days: form.preferred_days.length > 0 ? form.preferred_days : null,
        preferred_start_time: form.preferred_start_time || null,
        preferred_end_time: form.preferred_end_time || null,
        learning_goal_other: form.learning_goal === "other" ? form.learning_goal_other : null,
      };

      const result = await fetchApi<any>("/tutor-requests", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setRequestResult(result);
      setStep("results");
      toast.success("Tutor request submitted! Here are the recommended tutors.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectPreferredTutors = async () => {
    if (!requestResult?.id || selectedTutors.length === 0) return;
    try {
      await fetchApi(`/tutor-requests/${requestResult.id}/preferred-tutors`, {
        method: "POST",
        body: JSON.stringify({ tutor_profile_ids: selectedTutors }),
      });
      toast.success("Your preferences have been recorded!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save preferences");
    }
  };

  // Results view
  if (step === "results") {
    const recommendations = requestResult?.recommendations || [];
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 pb-20">
        <div className="text-center mb-8">
          <div className="inline-flex p-3 rounded-full bg-emerald-50 mb-4">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Request Submitted!</h1>
          <p className="text-slate-500 mt-1">Your request has been received. Here are the recommended tutors.</p>
        </div>

        {recommendations.length === 0 ? (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-900 font-bold">No tutors found matching your criteria</p>
              <p className="text-slate-500 text-sm mt-1">We'll notify you once a suitable tutor becomes available.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-slate-500">
                Found <span className="font-bold text-slate-900">{recommendations.length}</span> recommended tutor{recommendations.length !== 1 ? "s" : ""}
              </p>
              {selectedTutors.length > 0 && (
                <Button size="sm" onClick={handleSelectPreferredTutors}
                  className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-lg border-none">
                  <Star className="h-3.5 w-3.5 mr-1.5" /> Save {selectedTutors.length} Preference{selectedTutors.length !== 1 ? "s" : ""}
                </Button>
              )}
            </div>
            <div className="space-y-3">
              {recommendations.map((rec: RecommendedTutor) => (
                <Card key={rec.tutor_profile_id}
                  className={cn("rounded-2xl border-slate-100 shadow-sm transition-all cursor-pointer hover:shadow-md",
                    selectedTutors.includes(rec.tutor_profile_id) && "ring-2 ring-[#594fb6] border-[#594fb6]/30"
                  )}
                  onClick={() => setSelectedTutors((prev) =>
                    prev.includes(rec.tutor_profile_id)
                      ? prev.filter((id) => id !== rec.tutor_profile_id)
                      : [...prev, rec.tutor_profile_id]
                  )}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div className={cn("h-14 w-14 rounded-full flex items-center justify-center text-lg font-bold text-white",
                          selectedTutors.includes(rec.tutor_profile_id) ? "bg-[#594fb6]" : "bg-slate-300"
                        )}>
                          {rec.tutor?.user?.name?.charAt(0)?.toUpperCase() || "T"}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900">{rec.tutor?.user?.name || "Tutor"}</h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-slate-400">{rec.tutor?.city || "Location not set"}</span>
                            <span className="text-slate-200">·</span>
                            <span className="text-xs text-amber-600 font-medium">{rec.tutor_rating} ★</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {(rec.tutor?.subjects || []).map((s: string, i: number) => (
                              <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">{s}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1">
                          <span className="text-2xl font-extrabold text-[#594fb6]">{Math.round(rec.overall_score)}%</span>
                          <span className="text-[9px] text-slate-400">match</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-1">{rec.hourly_rate ? `${rec.hourly_rate} ETB/hr` : "Rate N/A"}</p>
                        {rec.distance_km && <p className="text-[10px] text-slate-400">{rec.distance_km.toFixed(1)} km away</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mt-3 pt-3 border-t border-slate-50">
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Star className="h-3 w-3 text-amber-400" /> {rec.subject_match_score}% subject
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Users className="h-3 w-3 text-blue-400" /> {rec.years_experience || 0}yr exp
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <MapPin className="h-3 w-3 text-emerald-400" /> {rec.distance_km ? `${rec.distance_km.toFixed(1)}km` : "N/A"}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="mt-6 p-4 bg-amber-50 rounded-2xl border border-amber-100">
              <p className="text-sm text-amber-800 font-medium flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Select your preferred tutors above. This helps our team make the best assignment.
              </p>
            </div>
          </>
        )}
        <Button variant="outline" className="w-full mt-4 rounded-xl border-slate-200"
          onClick={() => { setStep("form"); setSelectedTutors([]); }}>
          Submit Another Request
        </Button>
      </div>
    );
  }

  // Form view
  return (
    <div className="max-w-3xl mx-auto py-8 px-4 pb-20">
      <div className="text-center mb-8">
        <div className="inline-flex p-3 rounded-full bg-[#594fb6]/10 mb-4">
          <GraduationCap className="h-8 w-8 text-[#594fb6]" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">Find a Tutor</h1>
        <p className="text-slate-500 mt-1">Tell us what you need and we'll find the perfect tutor for you</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Contact */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Users className="h-5 w-5 text-[#594fb6]" /> Contact Information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Full Name *</Label>
              <Input value={form.requester_full_name} onChange={(e) => updateForm("requester_full_name", e.target.value)}
                required placeholder="Your name" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Phone *</Label>
              <Input value={form.requester_phone} onChange={(e) => updateForm("requester_phone", e.target.value)}
                required placeholder="+251..." className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-bold text-slate-700">Email (optional)</Label>
              <Input value={form.requester_email} onChange={(e) => updateForm("requester_email", e.target.value)}
                type="email" placeholder="email@example.com" className="rounded-lg border-slate-200 h-10" />
            </div>
          </CardContent>
        </Card>

        {/* Learning */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-5 w-5 text-[#594fb6]" /> Learning Information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Subject *</Label>
              <Select value={form.subject} onValueChange={(v) => updateForm("subject", v)} required>
                <SelectTrigger className="rounded-lg border-slate-200 h-10"><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Grade Level *</Label>
              <Select value={form.grade_level} onValueChange={(v) => updateForm("grade_level", v)} required>
                <SelectTrigger className="rounded-lg border-slate-200 h-10"><SelectValue placeholder="Select grade" /></SelectTrigger>
                <SelectContent>
                  {GRADE_LEVELS.map((g) => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Learning Goal *</Label>
              <Select value={form.learning_goal} onValueChange={(v) => updateForm("learning_goal", v)} required>
                <SelectTrigger className="rounded-lg border-slate-200 h-10"><SelectValue placeholder="Select goal" /></SelectTrigger>
                <SelectContent>
                  {LEARNING_GOALS.map((g) => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {form.learning_goal === "other" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Describe Your Goal</Label>
                <Input value={form.learning_goal_other} onChange={(e) => updateForm("learning_goal_other", e.target.value)}
                  placeholder="Please specify" className="rounded-lg border-slate-200 h-10" />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Teaching Mode *</Label>
              <Select value={form.teaching_mode} onValueChange={(v) => updateForm("teaching_mode", v)} required>
                <SelectTrigger className="rounded-lg border-slate-200 h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="physical">Physical</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Location (for physical/both) */}
        {(form.teaching_mode === "physical" || form.teaching_mode === "both") && (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <MapPin className="h-5 w-5 text-[#594fb6]" /> Your Location
              </CardTitle>
              <CardDescription>Where do you need tutoring?</CardDescription>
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
                <Label className="text-xs font-bold text-slate-700">Address</Label>
                <Input value={form.address} onChange={(e) => updateForm("address", e.target.value)}
                  className="rounded-lg border-slate-200 h-10" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Schedule */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Clock className="h-5 w-5 text-[#594fb6]" /> Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs font-bold text-slate-700 mb-2 block">Preferred Days</Label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => (
                  <button key={day} type="button" onClick={() => toggleDay(day)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium rounded-lg border transition-all capitalize",
                      form.preferred_days.includes(day)
                        ? "bg-[#594fb6] text-white border-[#594fb6]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#594fb6]/30"
                    )}>
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Preferred Start Time</Label>
                <Input type="time" value={form.preferred_start_time}
                  onChange={(e) => updateForm("preferred_start_time", e.target.value)}
                  className="rounded-lg border-slate-200 h-10" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Preferred End Time</Label>
                <Input type="time" value={form.preferred_end_time}
                  onChange={(e) => updateForm("preferred_end_time", e.target.value)}
                  className="rounded-lg border-slate-200 h-10" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Hours per Week</Label>
              <Input type="number" value={form.hours_per_week} onChange={(e) => updateForm("hours_per_week", e.target.value)}
                placeholder="e.g. 4" className="rounded-lg border-slate-200 h-10 max-w-[200px]" />
            </div>
          </CardContent>
        </Card>

        {/* Budget */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <DollarSign className="h-5 w-5 text-[#594fb6]" /> Budget (Optional)
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Min Budget / Hour</Label>
              <Input type="number" value={form.min_budget_hour} onChange={(e) => updateForm("min_budget_hour", e.target.value)}
                placeholder="e.g. 200" className="rounded-lg border-slate-200 h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Max Budget / Hour</Label>
              <Input type="number" value={form.max_budget_hour} onChange={(e) => updateForm("max_budget_hour", e.target.value)}
                placeholder="e.g. 1000" className="rounded-lg border-slate-200 h-10" />
            </div>
          </CardContent>
        </Card>

        {/* Additional Notes */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Sparkles className="h-5 w-5 text-[#594fb6]" /> Additional Notes (Optional)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea value={form.additional_notes} onChange={(e) => updateForm("additional_notes", e.target.value)}
              placeholder="Any specific requirements, areas of focus, or other information..."
              className="rounded-lg border-slate-200 min-h-[100px] resize-none" />
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <p className="text-xs text-slate-400 flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-[#594fb6]" />
            No account needed - we'll match you with the best tutors
          </p>
          <Button type="submit" disabled={submitting || !form.requester_full_name || !form.requester_phone || !form.subject || !form.grade_level || !form.learning_goal}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-xl h-11 px-8 font-bold shadow-lg shadow-[#594fb6]/20 border-none">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            Find a Tutor
          </Button>
        </div>
      </form>
    </div>
  );
}
