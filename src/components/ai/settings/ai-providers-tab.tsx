"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { aiSettingsApi, type AIProvider } from "@/lib/ai-settings-api";
import { RefreshCw, Activity, CheckCircle, AlertTriangle, XCircle, Edit, TestTube } from "lucide-react";
import { cn } from "@/lib/utils";

const PROVIDER_LOGOS: Record<string, string> = {
  gemini: "🔮",
  openai: "🤖",
  nvidia: "🟢",
  groq: "⚡",
  openrouter: "🌐",
  deepseek: "🧠",
  mistral: "🌬️",
  together: "🔥",
  huggingface: "🤗",
  cohere: "📡",
  cerebras: "💎",
  cloudflare: "☁️",
};

const CAPABILITY_LABELS: Record<string, string> = {
  supports_chat: "Chat",
  supports_stream: "Streaming",
  supports_vision: "Vision",
  supports_embeddings: "Embeddings",
  supports_audio: "Audio",
  supports_image_generation: "Images",
  supports_function_calling: "Function Calling",
  supports_json: "JSON Mode",
};

function getHealthBadge(status: string) {
  switch (status) {
    case "healthy":
      return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="h-3 w-3" />Healthy</Badge>;
    case "degraded":
      return <Badge className="bg-amber-100 text-amber-700 border-amber-200 gap-1"><AlertTriangle className="h-3 w-3" />Degraded</Badge>;
    case "down":
      return <Badge className="bg-red-100 text-red-700 border-red-200 gap-1"><XCircle className="h-3 w-3" />Down</Badge>;
    case "auth_error":
      return <Badge className="bg-orange-100 text-orange-700 border-orange-200 gap-1"><AlertTriangle className="h-3 w-3" />Auth Error</Badge>;
    default:
      return <Badge variant="outline" className="text-slate-400 gap-1"><Activity className="h-3 w-3" />Unknown</Badge>;
  }
}

export default function AIProvidersTab() {
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProvider, setEditingProvider] = useState<AIProvider | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [healthChecking, setHealthChecking] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});

  useEffect(() => {
    fetchProviders();
  }, []);

  const fetchProviders = async () => {
    try {
      setLoading(true);
      const data = await aiSettingsApi.listProviders();
      setProviders(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error("Failed to fetch providers:", error);
      toast.error(error?.message || "Failed to load AI providers");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await aiSettingsApi.toggleProvider(id);
      toast.success("Provider status updated");
      fetchProviders();
    } catch (error: any) {
      toast.error(error?.message || "Failed to toggle provider");
    }
  };

  const handleTestConnection = async (id: string) => {
    try {
      const result = await aiSettingsApi.testProviderConnection(id);
      setTestResults((prev) => ({ ...prev, [id]: result }));
      if (result.success) {
        toast.success(result.message || "Connection successful!");
      } else {
        toast.error(result.message || "Connection failed");
      }
    } catch (error: any) {
      toast.error(error?.message || "Connection test failed");
    }
  };

  const handleHealthCheckAll = async () => {
    try {
      setHealthChecking(true);
      const results: any = await aiSettingsApi.healthCheckAllProviders();
      if (results?.failed && results.failed > 0) {
        toast.warning(`Health check complete: ${results.failed} provider(s) unhealthy`);
      } else {
        toast.success("Health check complete: all providers healthy");
      }
      fetchProviders();
    } catch (error: any) {
      toast.error(error?.message || "Health check failed");
    } finally {
      setHealthChecking(false);
    }
  };

  const handleUpdateProvider = async () => {
    if (!editingProvider) return;
    try {
      await aiSettingsApi.updateProvider(editingProvider.id, editingProvider);
      toast.success("Provider updated");
      setIsEditOpen(false);
      fetchProviders();
    } catch (error: any) {
      toast.error(error?.message || "Failed to update provider");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">AI Providers</h3>
          <p className="text-sm text-slate-500">Manage AI provider configurations</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleHealthCheckAll}
            disabled={healthChecking}
            className="rounded-xl border-slate-200"
          >
            <Activity className={cn("h-4 w-4 mr-2", healthChecking && "animate-pulse")} />
            Health Check All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProviders}
            className="rounded-xl border-slate-200"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Provider</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Status</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Health</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Priority</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Default Model</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Capabilities</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-48 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading providers...
                  </TableCell>
                </TableRow>
              ) : providers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-48 text-center text-slate-400">
                    No providers found. Run the seeder or add a provider.
                  </TableCell>
                </TableRow>
              ) : (
                providers.map((provider) => (
                  <TableRow key={provider.id} className="hover:bg-slate-50/50">
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{PROVIDER_LOGOS[provider.slug] || "🤖"}</span>
                        <div>
                          <span className="font-semibold text-slate-900">{provider.name}</span>
                          <span className="block text-xs text-slate-400 font-mono">{provider.slug}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={provider.enabled}
                        onCheckedChange={() => handleToggle(provider.id)}
                        className="data-[state=checked]:bg-emerald-500 scale-75"
                      />
                    </TableCell>
                    <TableCell>{getHealthBadge(provider.health_status)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono bg-slate-50">
                        #{provider.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono text-slate-600">{provider.default_model || "—"}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {Object.entries(CAPABILITY_LABELS).map(([key, label]) =>
                          (provider as any)[key] ? (
                            <Badge key={key} variant="outline" className="text-[9px] px-1.5 py-0 bg-purple-50 text-purple-600 border-purple-100">
                              {label}
                            </Badge>
                          ) : null
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => {
                            setEditingProvider({ ...provider });
                            setIsEditOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4 text-slate-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleTestConnection(provider.id)}
                          title="Test Connection"
                        >
                          <TestTube className="h-4 w-4 text-slate-400" />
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

      {/* Test Results */}
      {Object.keys(testResults).length > 0 && (
        <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
            <CardTitle className="text-sm font-bold text-slate-700">Recent Connection Tests</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {Object.entries(testResults).map(([id, result]) => {
              const provider = providers.find((p) => p.id === id);
              return (
                <div key={id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <div className="flex items-center gap-2">
                    {result.success ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                    <span className="font-medium text-sm">{provider?.name || id}</span>
                  </div>
                  <span className="text-xs text-slate-500">{result.message}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Edit Provider Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[600px] rounded-2xl p-0 overflow-hidden">
          <div className="bg-purple-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Edit Provider</DialogTitle>
            </DialogHeader>
          </div>
          {editingProvider && (
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Name</Label>
                  <Input
                    value={editingProvider.name}
                    onChange={(e) => setEditingProvider({ ...editingProvider, name: e.target.value })}
                    className="h-10 rounded-lg border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Base URL</Label>
                  <Input
                    value={editingProvider.base_url}
                    onChange={(e) => setEditingProvider({ ...editingProvider, base_url: e.target.value })}
                    className="h-10 rounded-lg font-mono text-xs border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Default Model</Label>
                  <Input
                    value={editingProvider.default_model || ""}
                    onChange={(e) => setEditingProvider({ ...editingProvider, default_model: e.target.value })}
                    className="h-10 rounded-lg font-mono text-xs border-slate-200"
                    placeholder="gpt-4.1-mini"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Priority</Label>
                  <Input
                    type="number"
                    value={editingProvider.priority}
                    onChange={(e) => setEditingProvider({ ...editingProvider, priority: parseInt(e.target.value) || 0 })}
                    className="h-10 rounded-lg border-slate-200"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-bold text-slate-700">Capabilities</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(CAPABILITY_LABELS).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 cursor-pointer hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={(editingProvider as any)[key] || false}
                        onChange={(e) =>
                          setEditingProvider({ ...editingProvider, [key]: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500/20"
                      />
                      <span className="text-xs font-medium text-slate-600">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100">
                <Button variant="ghost" onClick={() => setIsEditOpen(false)} className="rounded-lg">Cancel</Button>
                <Button onClick={handleUpdateProvider} className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
                  Save Changes
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
