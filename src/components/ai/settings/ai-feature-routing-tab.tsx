"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { aiSettingsApi, type AIProvider, type AIFeatureRoute } from "@/lib/ai-settings-api";
import { RefreshCw, Plus, Edit, Trash2, Power, PowerOff, GitBranch, Route, Sliders, Database, Cpu } from "lucide-react";
import { cn } from "@/lib/utils";

const FEATURE_OPTIONS = [
  "question-explanation",
  "content-analysis",
  "question-generation",
  "question-extraction",
  "exam-analysis",
  "hint-generation",
  "adaptive-learning",
  "content-enhancement",
  "bulk-categorize",
  "ai-suggestions",
  "study-plan-generation",
  "curriculum-blueprint",
];

const FEATURE_LABELS: Record<string, string> = {
  "question-explanation": "Question Explanation",
  "content-analysis": "Content Analysis",
  "question-generation": "Question Generation",
  "question-extraction": "Question Extraction",
  "exam-analysis": "Exam Analysis",
  "hint-generation": "Hint Generation",
  "adaptive-learning": "Adaptive Learning",
  "content-enhancement": "Content Enhancement",
  "bulk-categorize": "Bulk Categorize",
  "ai-suggestions": "AI Suggestions",
  "study-plan-generation": "Study Plan Generation",
  "curriculum-blueprint": "Curriculum Blueprint",
};

export default function AIFeatureRoutingTab() {
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [routes, setRoutes] = useState<AIFeatureRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Partial<AIFeatureRoute> | null>(null);
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [providersData, routesData] = await Promise.all([
        aiSettingsApi.listProviders(),
        aiSettingsApi.listFeatureRoutes(),
      ]);
      setProviders(Array.isArray(providersData) ? providersData : []);
      setRoutes(Array.isArray(routesData) ? routesData : []);
    } catch (error: any) {
      console.error("Failed to load feature routes:", error);
      toast.error(error?.message || "Failed to load feature routes");
    } finally {
      setLoading(false);
    }
  };

  const enabledProviders = providers.filter((p) => p.enabled);

  // Reset fallback provider when primary changes to avoid duplicates
  useEffect(() => {
    if (editingRoute?.fallback_provider_id === editingRoute?.primary_provider_id) {
      setEditingRoute((prev) => prev ? { ...prev, fallback_provider_id: undefined } : prev);
    }
  }, [editingRoute?.primary_provider_id]);

  const handleCreate = () => {
    setEditingRoute({
      feature: "",
      primary_provider_id: enabledProviders[0]?.id || "",
      primary_model: "",
      temperature: 0.7,
      top_p: 1,
      max_tokens: 2048,
      cache_enabled: true,
      cache_minutes: 60,
      enabled: true,
    });
    setIsNew(true);
    setIsDialogOpen(true);
  };

  const handleEdit = (route: AIFeatureRoute) => {
    setEditingRoute({ ...route });
    setIsNew(false);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editingRoute) return;
    try {
      if (isNew) {
        await aiSettingsApi.createFeatureRoute(editingRoute as any);
        toast.success("Feature route created");
      } else if (editingRoute.id) {
        await aiSettingsApi.updateFeatureRoute(editingRoute.id, editingRoute);
        toast.success("Feature route updated");
      }
      setIsDialogOpen(false);
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to save feature route");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this feature route?")) return;
    try {
      await aiSettingsApi.deleteFeatureRoute(id);
      toast.success("Feature route deleted");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete feature route");
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await aiSettingsApi.toggleFeatureRoute(id);
      toast.success("Route status updated");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to toggle route");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Feature Routing</h3>
          <p className="text-sm text-slate-500">Map AI features to primary and fallback providers</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadData} className="rounded-xl border-slate-200">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Button size="sm" onClick={handleCreate} className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl">
            <Plus className="h-4 w-4 mr-2" /> Add Route
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Feature</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Primary Provider</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Fallback</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Model</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Params</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Cache</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Status</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-48 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading routes...
                  </TableCell>
                </TableRow>
              ) : routes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-48 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <GitBranch className="h-8 w-8 text-slate-300" />
                      <p className="text-slate-500 font-medium">No feature routes configured</p>
                      <p className="text-xs text-slate-400">Create a route to map AI features to providers</p>
                      <Button size="sm" onClick={handleCreate} className="mt-2 rounded-xl">
                        <Plus className="h-4 w-4 mr-2" /> Add Route
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                routes.map((route) => (
                  <TableRow key={route.id} className="hover:bg-slate-50/50">
                    <TableCell className="py-3">
                      <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-100">
                        {FEATURE_LABELS[route.feature] || route.feature}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-800">
                          {route.primary_provider?.name || providers.find((p) => p.id === route.primary_provider_id)?.name || "—"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {route.fallback_provider_id ? (
                        <span className="text-sm text-slate-600">
                          {route.fallback_provider?.name || providers.find((p) => p.id === route.fallback_provider_id)?.name || "—"}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono text-slate-600">{route.primary_model || "—"}</span>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-slate-500">
                        <div>Temp: {route.temperature ?? 0.7}</div>
                        <div>Max: {route.max_tokens ?? 2048}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {route.cache_enabled ? (
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-200">
                          {route.cache_minutes}m
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">Off</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={route.enabled}
                        onCheckedChange={() => handleToggle(route.id)}
                        className="data-[state=checked]:bg-emerald-500 scale-75"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(route)}>
                          <Edit className="h-4 w-4 text-slate-400" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-400 hover:text-red-600" onClick={() => handleDelete(route.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[600px] rounded-2xl p-0 overflow-hidden">
          <div className="bg-purple-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">{isNew ? "Add" : "Edit"} Feature Route</DialogTitle>
              <DialogDescription className="text-purple-200 text-sm">Configure provider routing for an AI feature</DialogDescription>
            </DialogHeader>
          </div>
          {editingRoute && (
            <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Feature</Label>
                <Select
                  value={editingRoute.feature}
                  onValueChange={(val) => setEditingRoute({ ...editingRoute, feature: val })}
                  disabled={!isNew}
                >
                  <SelectTrigger className="h-10 rounded-lg border-slate-200">
                    <SelectValue placeholder="Select feature" />
                  </SelectTrigger>
                  <SelectContent>
                    {FEATURE_OPTIONS.map((f) => (
                      <SelectItem key={f} value={f}>{FEATURE_LABELS[f] || f}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Primary Provider</Label>
                  <Select
                    value={editingRoute.primary_provider_id}
                    onValueChange={(val) => setEditingRoute({ ...editingRoute, primary_provider_id: val })}
                  >
                    <SelectTrigger className="h-10 rounded-lg border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {enabledProviders.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Primary Model</Label>
                  <Input
                    value={editingRoute.primary_model || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, primary_model: e.target.value })}
                    placeholder="gpt-4.1-mini"
                    className="h-10 rounded-lg font-mono text-xs border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Fallback Provider</Label>
                  <Select
                    value={editingRoute.fallback_provider_id || ""}
                    onValueChange={(val) => setEditingRoute({ ...editingRoute, fallback_provider_id: val === "none" ? undefined : val })}
                  >
                    <SelectTrigger className="h-10 rounded-lg border-slate-200">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Fallback</SelectItem>
                      {enabledProviders.filter((p) => p.id !== editingRoute.primary_provider_id).map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Fallback Model</Label>
                  <Input
                    value={editingRoute.fallback_model || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, fallback_model: e.target.value })}
                    placeholder="Same as primary"
                    className="h-10 rounded-lg font-mono text-xs border-slate-200"
                    disabled={!editingRoute.fallback_provider_id}
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-purple-500" /> Generation Parameters
                </h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Temperature</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={editingRoute.temperature ?? 0.7}
                      onChange={(e) => setEditingRoute({ ...editingRoute, temperature: parseFloat(e.target.value) || 0.7 })}
                      className="h-10 rounded-lg border-slate-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Top P</Label>
                    <Input
                      type="number"
                      step="0.05"
                      min="0"
                      max="1"
                      value={editingRoute.top_p ?? 1}
                      onChange={(e) => setEditingRoute({ ...editingRoute, top_p: parseFloat(e.target.value) || 1 })}
                      className="h-10 rounded-lg border-slate-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Max Tokens</Label>
                    <Input
                      type="number"
                      min={64}
                      max={128000}
                      value={editingRoute.max_tokens ?? 2048}
                      onChange={(e) => setEditingRoute({ ...editingRoute, max_tokens: parseInt(e.target.value) || 2048 })}
                      className="h-10 rounded-lg border-slate-200"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <Database className="h-4 w-4 text-purple-500" /> Cache Settings
                </h4>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingRoute.cache_enabled || false}
                      onChange={(e) => setEditingRoute({ ...editingRoute, cache_enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-purple-600"
                    />
                    <span className="text-sm font-medium text-slate-700">Enable Response Cache</span>
                  </label>
                  {editingRoute.cache_enabled && (
                    <div className="flex items-center gap-2">
                      <Label className="text-xs font-bold text-slate-500">Cache TTL (min):</Label>
                      <Input
                        type="number"
                        min={1}
                        max={1440}
                        value={editingRoute.cache_minutes ?? 60}
                        onChange={(e) => setEditingRoute({ ...editingRoute, cache_minutes: parseInt(e.target.value) || 60 })}
                        className="h-8 w-20 rounded-lg border-slate-200 text-center"
                      />
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100">
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-lg">Cancel</Button>
                <Button onClick={handleSave} className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
                  {isNew ? "Create Route" : "Save Changes"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
