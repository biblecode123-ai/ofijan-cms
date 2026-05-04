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
import { Switch } from "@/components/ui/switch";
import {
  Bell,
  Target,
  MapPin,
  Briefcase,
  Wallet,
  Zap,
  Save,
  RefreshCw,
  CheckCircle2,
  Trash2,
  Plus,
  Send
} from "lucide-react";
import { userApi } from "@/lib/api";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface JobPreference {
  categories: string[];
  departments: string[];
  locations: string[];
  min_salary: string;
  skills: string[];
  telegram_notifications: boolean;
  telegram_id?: string;
}

export function JobPreferences() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState<JobPreference>({
    categories: [],
    departments: [],
    locations: [],
    min_salary: "",
    skills: [],
    telegram_notifications: false,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await userApi.getJobPreferences();
        if (data) {
          setPrefs(data);
        }
      } catch (error) {
        console.error("Failed to load preferences:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      await userApi.saveJobPreferences(prefs);
      toast.success("Preferences saved successfully!");
    } catch (error) {
      toast.error("Failed to save preferences");
    } finally {
      setSaving(false);
    }
  };

  const addItem = (field: 'categories' | 'departments' | 'locations' | 'skills', value: string) => {
    if (value && !prefs[field].includes(value)) {
      setPrefs(prev => ({ ...prev, [field]: [...prev[field], value] }));
    }
  };

  const removeItem = (field: 'categories' | 'departments' | 'locations' | 'skills', value: string) => {
    setPrefs(prev => ({ ...prev, [field]: prev[field].filter(v => v !== value) }));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        <p className="text-slate-500 font-medium">Synchronizing preferences...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Interests Panel */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-purple-50 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="bg-slate-50/80 border-b p-8">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl text-purple-600">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-xl font-black text-slate-800 tracking-tight">Focus Areas</CardTitle>
                  <CardDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tailor your job feed</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              {/* Departments */}
              <div className="space-y-4">
                <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Desired Departments</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g. IT, Finance, HR"
                    className="rounded-xl border-slate-200 h-11 transition-all focus:ring-4 focus:ring-purple-100"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addItem('departments', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = "";
                      }
                    }}
                  />
                  <Button size="icon" variant="outline" className="h-11 w-11 rounded-xl shadow-sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {prefs.departments.map(dept => (
                    <Badge key={dept} className="bg-purple-50 text-[#594fb6] border-none px-3 py-1.5 rounded-lg group cursor-pointer hover:bg-red-50 hover:text-red-700 transition-all font-bold text-xs" onClick={() => removeItem('departments', dept)}>
                      {dept}
                      <Trash2 className="h-3 w-3 ml-2 opacity-0 group-hover:opacity-100" />
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Locations */}
              <div className="space-y-4">
                <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Preferred Locations</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g. Remote, Addis Ababa"
                    className="rounded-xl border-slate-200 h-11 transition-all focus:ring-4 focus:ring-purple-100"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addItem('locations', (e.target as HTMLInputElement).value);
                        (e.target as HTMLInputElement).value = "";
                      }
                    }}
                  />
                  <Button size="icon" variant="outline" className="h-11 w-11 rounded-xl shadow-sm">
                    <MapPin className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {prefs.locations.map(loc => (
                    <Badge key={loc} className="bg-purple-50 text-purple-700 border-none px-3 py-1.5 rounded-lg group cursor-pointer hover:bg-red-50 hover:text-red-700 transition-all font-bold text-xs" onClick={() => removeItem('locations', loc)}>
                      {loc}
                      <Trash2 className="h-3 w-3 ml-2 opacity-0 group-hover:opacity-100" />
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Min Salary */}
              <div className="space-y-4">
                <Label className="text-slate-700 font-black text-[10px] uppercase tracking-wider ml-1">Expected Minimum Salary</Label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <Input
                    placeholder="e.g. 50,000 ETB"
                    className="rounded-xl border-slate-200 h-12 pl-12 font-bold focus:ring-4 focus:ring-emerald-100 transition-all"
                    value={prefs.min_salary}
                    onChange={(e) => setPrefs(prev => ({ ...prev, min_salary: e.target.value }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Notifications Panel */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-emerald-500/5 rounded-[2.5rem] overflow-hidden bg-white">
            <CardHeader className="bg-slate-900 text-white p-8">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-xl font-black tracking-tight">Global Alerts</CardTitle>
                  <CardDescription className="text-slate-400 font-bold text-[10px] uppercase tracking-widest italic">Instant connection</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-10">
              <div className="flex items-center justify-between p-6 rounded-3xl bg-slate-50 border border-slate-100 transition-all hover:shadow-md group">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Send className="h-4 w-4 text-[#594fb6]" />
                    <Label className="text-slate-800 font-black text-sm tracking-tight">Telegram Alerts</Label>
                  </div>
                  <p className="text-[10px] font-medium text-slate-500 leading-relaxed max-w-[200px]">Get instant job matches delivered directly to your Telegram bot.</p>
                </div>
                <Switch
                  checked={prefs.telegram_notifications}
                  onCheckedChange={(checked) => setPrefs(prev => ({ ...prev, telegram_notifications: checked }))}
                  className="data-[state=checked]:bg-[#594fb6] scale-125"
                />
              </div>

              {prefs.telegram_notifications && (
                <div className="space-y-4 animate-in slide-in-from-top-4 duration-500">
                  <Label className="text-slate-500 font-black text-[10px] uppercase tracking-wider ml-1">Telegram User ID / Username</Label>
                  <Input
                    placeholder="@john_doe or 123456789"
                    className="h-12 rounded-xl border-slate-200 bg-white font-bold"
                    value={prefs.telegram_id || ""}
                    onChange={(e) => setPrefs(prev => ({ ...prev, telegram_id: e.target.value }))}
                  />
                  <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 flex items-start gap-3">
                    <Zap className="h-4 w-4 text-[#594fb6] mt-0.5" />
                    <p className="text-[10px] font-bold text-[#4a41a0] leading-normal">
                      Make sure to start a conversation with our bot <span className="underline cursor-pointer">@OfijanSupportBot</span> first!
                    </p>
                  </div>
                </div>
              )}

              <Separator />

              <div className="space-y-6">
                <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Lifecycle Status
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center gap-2">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tight">Match Rate</p>
                    <h4 className="text-2xl font-black text-slate-800">92%</h4>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 flex flex-col items-center justify-center gap-2">
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-tight">Active</p>
                    <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="bg-slate-50/50 p-8 border-t">
              <Button
                className="w-full h-14 bg-slate-900 hover:bg-black text-white font-black uppercase text-xs tracking-[0.3em] rounded-2xl shadow-xl active:scale-95 transition-all gap-4 ring-8 ring-slate-900/5"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <RefreshCw className="h-5 w-5 animate-spin" />
                ) : (
                  <Save className="h-5 w-5" />
                )}
                Commit Preferences
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
