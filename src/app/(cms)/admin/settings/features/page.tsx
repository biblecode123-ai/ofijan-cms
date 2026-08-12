"use client";

import React, { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription,
  CardFooter
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Lock, 
  Unlock, 
  Sparkles, 
  Settings2, 
  RefreshCw,
  Search,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert
} from "lucide-react";
import { adminApi } from "@/lib/api";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";

interface FeatureSetting {
  id: number;
  feature_name: string;
  display_name: string;
  description: string;
  is_premium: boolean;
  is_active: boolean;
}

export default function FeatureSettingsPage() {
  const [features, setFeatures] = useState<FeatureSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchFeatures = async () => {
    try {
      setLoading(true);
      const data = await adminApi.getFeatureSettings();
      setFeatures(data || []);
    } catch (error) {
      console.error("Failed to fetch features:", error);
      toast.error((error as Error)?.message || "Failed to load feature settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeatures();
  }, []);

  const handleTogglePremium = async (feature: FeatureSetting) => {
    try {
      if (feature.is_premium) {
        await adminApi.setFeatureFree(feature.id);
        toast.success(`${feature.display_name} is now FREE.`);
      } else {
        await adminApi.setFeaturePremium(feature.id);
        toast.success(`${feature.display_name} is now PREMIUM.`);
      }
      // Update local state
      setFeatures(features.map(f => 
        f.id === feature.id ? { ...f, is_premium: !f.is_premium } : f
      ));
    } catch (error) {
      console.error("Failed to update feature state:", error);
      toast.error("Failed to update feature setting.");
    }
  };

  const handleToggleActive = async (feature: FeatureSetting) => {
    try {
      await adminApi.toggleFeature(feature.id);
      toast.success(`${feature.display_name} is now ${!feature.is_active ? 'ACTIVE' : 'INACTIVE'}.`);
      setFeatures(features.map(f => 
        f.id === feature.id ? { ...f, is_active: !f.is_active } : f
      ));
    } catch (error) {
      console.error("Failed to toggle feature:", error);
      toast.error("Failed to update feature status.");
    }
  };

  const handleSeedDefaults = async () => {
    try {
      setLoading(true);
      await adminApi.seedDefaultFeatures();
      toast.success("Default features seeded successfully.");
      fetchFeatures();
    } catch (error) {
      console.error("Failed to seed features:", error);
      toast.error("Failed to seed default features.");
    } finally {
      setLoading(false);
    }
  };

  const filteredFeatures = features.filter(f => 
    (f.display_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
    (f.feature_name?.toLowerCase() || "").includes(searchQuery.toLowerCase())
  );

  if (loading && features.length === 0) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feature Management</h1>
          <p className="text-muted-foreground mt-1">
            Control which platform features are free for everyone or restricted to premium users.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchFeatures} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={handleSeedDefaults} className="gap-2">
            <Sparkles className="h-4 w-4" />
            Seed Defaults
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
          <Input
            placeholder="Search features..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {filteredFeatures.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 py-20 text-center border-dashed border-2">
          <div className="bg-slate-50 p-4 rounded-full mb-4">
            <Settings2 className="h-8 w-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold">No features found</h3>
          <p className="text-slate-500 max-w-xs mx-auto mt-2">
             No features match your search or the platform features haven't been initialized yet.
          </p>
          <Button variant="outline" className="mt-6" onClick={handleSeedDefaults}>
            Initialize Default Features
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFeatures.map((feature) => (
            <Card key={feature.id} className={`overflow-hidden border-2 transition-all duration-200 ${feature.is_premium ? 'border-primary/20 shadow-primary/5' : 'border-slate-100 shadow-sm'}`}>
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <CardTitle className="text-xl font-bold">{feature.display_name}</CardTitle>
                    <code className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">
                      {feature.feature_name}
                    </code>
                  </div>
                  <Badge variant={feature.is_active ? "success" : "secondary"} className="h-6">
                    {feature.is_active ? "Active" : "Disabled"}
                  </Badge>
                </div>
                <CardDescription className="mt-3 line-clamp-2 h-10">
                  {feature.description}
                </CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-6 pt-2">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    {feature.is_premium ? (
                      <div className="bg-primary/10 p-2 rounded-full">
                        <Lock className="h-4 w-4 text-primary" />
                      </div>
                    ) : (
                      <div className="bg-slate-200 p-2 rounded-full">
                        <Unlock className="h-4 w-4 text-slate-600" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-semibold">{feature.is_premium ? "Premium Only" : "Free Access"}</p>
                      <p className="text-[10px] text-slate-500">
                        {feature.is_premium ? "Requires paid subscription" : "Available to all students"}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={feature.is_premium}
                    onCheckedChange={() => handleTogglePremium(feature)}
                  />
                </div>

                <div className="flex items-center justify-between px-3">
                  <div className="flex items-center gap-2">
                    {feature.is_active ? 
                      <ShieldCheck className="h-4 w-4 text-green-600" /> : 
                      <ShieldAlert className="h-4 w-4 text-slate-400" />
                    }
                    <span className="text-sm font-medium">Feature Status</span>
                  </div>
                  <Button 
                    variant={feature.is_active ? "ghost" : "outline"} 
                    size="sm" 
                    className={`h-8 font-bold ${feature.is_active ? 'text-destructive hover:bg-destructive/5' : 'text-primary'}`}
                    onClick={() => handleToggleActive(feature)}
                  >
                    {feature.is_active ? "Disable" : "Enable"}
                  </Button>
                </div>
              </CardContent>
              
              <CardFooter className="bg-slate-50/50 py-3 border-t">
                 <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                   <CheckCircle2 className="h-3 w-3" />
                   Last modified just now
                 </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
