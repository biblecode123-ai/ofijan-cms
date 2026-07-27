"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import { aiSettingsApi, type AIProvider, type AIApiKey } from "@/lib/ai-settings-api";
import { RefreshCw, Key, Plus, Trash2, Edit, Copy, TestTube, Power, PowerOff, AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AIApiKeysTab() {
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [keysByProvider, setKeysByProvider] = useState<Record<string, AIApiKey[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<Partial<AIApiKey> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [plaintextKey, setPlaintextKey] = useState("");
  const [testingKey, setTestingKey] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const providersData = await aiSettingsApi.listProviders();
      const providersList = Array.isArray(providersData) ? providersData : [];
      setProviders(providersList);

      // Load keys for each provider
      const keyMap: Record<string, AIApiKey[]> = {};
      await Promise.all(
        providersList.map(async (p: AIProvider) => {
          try {
            const keys = await aiSettingsApi.listProviderKeys(p.id);
            keyMap[p.id] = Array.isArray(keys) ? keys : [];
          } catch {
            keyMap[p.id] = [];
          }
        })
      );
      setKeysByProvider(keyMap);
    } catch (error: any) {
      console.error("Failed to load API keys:", error);
      toast.error(error?.message || "Failed to load API keys");
    } finally {
      setLoading(false);
    }
  };

  const getFilteredData = () => {
    if (selectedProvider === "all") {
      return Object.entries(keysByProvider).flatMap(([providerId, keys]) =>
        keys.map((k) => ({ ...k, provider: providers.find((p) => p.id === providerId) }))
      );
    }
    return (keysByProvider[selectedProvider] || []).map((k) => ({
      ...k,
      provider: providers.find((p) => p.id === selectedProvider),
    }));
  };

  const handleCreateKey = () => {
    setEditingKey({
      provider_id: selectedProvider !== "all" ? selectedProvider : (providers[0]?.id || ""),
      name: "",
      priority: 0,
      daily_limit: 0,
      monthly_limit: 0,
      is_backup: false,
      notes: "",
    });
    setPlaintextKey("");
    setIsNew(true);
    setIsDialogOpen(true);
  };

  const handleEditKey = (key: AIApiKey) => {
    setEditingKey({ ...key });
    setIsNew(false);
    setIsDialogOpen(true);
  };

  const handleSaveKey = async () => {
    if (!editingKey) return;
    try {
      if (isNew) {
        const createData = {
          ...editingKey,
          api_key: plaintextKey,
        } as any;
        await aiSettingsApi.createKey(createData);
        toast.success("API key created");
      } else if (editingKey.id) {
        await aiSettingsApi.updateKey(editingKey.id, editingKey);
        toast.success("API key updated");
      }
      setIsDialogOpen(false);
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to save API key");
    }
  };

  const handleDeleteKey = async (id: string) => {
    if (!confirm("Are you sure you want to delete this API key?")) return;
    try {
      await aiSettingsApi.deleteKey(id);
      toast.success("API key deleted");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete API key");
    }
  };

  const handleToggleKey = async (id: string) => {
    try {
      await aiSettingsApi.toggleKey(id);
      toast.success("Key status updated");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to toggle key");
    }
  };

  const handleTestKey = async (id: string) => {
    try {
      setTestingKey(id);
      const result = await aiSettingsApi.testKey(id);
      if (result.success) {
        toast.success(result.message || "Key is valid!");
      } else {
        toast.error(result.message || "Key test failed");
      }
    } catch (error: any) {
      toast.error(error?.message || "Key test failed");
    } finally {
      setTestingKey(null);
    }
  };

  const handleCopyKey = (key: AIApiKey) => {
    if (key.encrypted_api_key) {
      navigator.clipboard.writeText(key.encrypted_api_key);
      toast.success("API key copied to clipboard");
    } else {
      toast.error("Cannot copy encrypted key");
    }
  };

  const filteredKeys = getFilteredData();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">API Keys</h3>
          <p className="text-sm text-slate-500">Manage API keys per provider with rotation support</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedProvider} onValueChange={setSelectedProvider}>
            <SelectTrigger className="w-[200px] h-10 rounded-xl border-slate-200">
              <SelectValue placeholder="Filter by provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Providers</SelectItem>
              {providers.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            onClick={handleCreateKey}
            className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl"
          >
            <Plus className="h-4 w-4 mr-2" /> Add Key
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Name / Provider</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Key</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Status</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Usage</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Priority</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Failures</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-48 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading keys...
                  </TableCell>
                </TableRow>
              ) : filteredKeys.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-48 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Key className="h-8 w-8 text-slate-300" />
                      <p className="text-slate-500 font-medium">No API keys configured</p>
                      <p className="text-xs text-slate-400">Add an API key to start using this provider</p>
                      <Button size="sm" onClick={handleCreateKey} className="mt-2 rounded-xl">
                        <Plus className="h-4 w-4 mr-2" /> Add Key
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredKeys.map((key) => (
                  <TableRow key={key.id} className="hover:bg-slate-50/50">
                    <TableCell className="py-3">
                      <div>
                        <span className="font-semibold text-slate-900">{key.name}</span>
                        <span className="block text-xs text-slate-400">{key.provider?.name || "Unknown"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="text-xs font-mono bg-slate-100 px-2 py-1 rounded-md text-slate-600">
                          {key.masked_key || "••••••••"}
                        </code>
                        {key.encrypted_api_key && (
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleCopyKey(key)}>
                            <Copy className="h-3 w-3 text-slate-400" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          "capitalize",
                          key.status === "active"
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : key.status === "inactive"
                            ? "bg-slate-100 text-slate-500 border-slate-200"
                            : "bg-red-100 text-red-700 border-red-200"
                        )}
                        variant="outline"
                      >
                        {key.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-slate-600">
                        <span className="font-medium">{key.used_today || 0}</span> / {key.daily_limit || "∞"} today
                        <br />
                        <span className="font-medium">{key.used_this_month || 0}</span> / {key.monthly_limit || "∞"} month
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono bg-slate-50">
                        #{key.priority}
                      </Badge>
                      {key.is_backup && (
                        <Badge className="ml-1 bg-amber-100 text-amber-700 border-amber-200">Backup</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {key.failure_count > 0 ? (
                          <>
                            <AlertTriangle className="h-3 w-3 text-red-400" />
                            <span className="text-xs text-red-600 font-medium">{key.failure_count}</span>
                          </>
                        ) : (
                          <span className="text-xs text-emerald-600">0</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleToggleKey(key.id)}
                          title={key.status === "active" ? "Disable" : "Enable"}
                        >
                          {key.status === "active" ? (
                            <PowerOff className="h-4 w-4 text-slate-400" />
                          ) : (
                            <Power className="h-4 w-4 text-emerald-500" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleTestKey(key.id)}
                          disabled={testingKey === key.id}
                          title="Test Key"
                        >
                          <TestTube className={cn("h-4 w-4 text-slate-400", testingKey === key.id && "animate-pulse")} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleEditKey(key)}
                          title="Edit"
                        >
                          <Edit className="h-4 w-4 text-slate-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-400 hover:text-red-600"
                          onClick={() => handleDeleteKey(key.id)}
                          title="Delete"
                        >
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

      {/* Add/Edit Key Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl p-0 overflow-hidden">
          <div className="bg-purple-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">{isNew ? "Add" : "Edit"} API Key</DialogTitle>
              <DialogDescription className="text-purple-200 text-sm">
                {isNew ? "Add a new API key for an AI provider" : "Update API key configuration"}
              </DialogDescription>
            </DialogHeader>
          </div>
          {editingKey && (
            <div className="p-6 space-y-5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Provider</Label>
                <Select
                  value={editingKey.provider_id}
                  onValueChange={(val) => setEditingKey({ ...editingKey, provider_id: val })}
                  disabled={!isNew}
                >
                  <SelectTrigger className="h-10 rounded-lg border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Key Name</Label>
                <Input
                  value={editingKey.name || ""}
                  onChange={(e) => setEditingKey({ ...editingKey, name: e.target.value })}
                  placeholder="e.g., Production Key, Backup Key"
                  className="h-10 rounded-lg border-slate-200"
                />
              </div>
              {isNew && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">API Key</Label>
                  <Input
                    type="password"
                    value={plaintextKey}
                    onChange={(e) => setPlaintextKey(e.target.value)}
                    placeholder="sk-..."
                    className="h-10 rounded-lg font-mono border-slate-200"
                  />
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <Shield className="h-3 w-3" /> Key will be encrypted before storage
                  </p>
                </div>
              )}
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Priority</Label>
                  <Input
                    type="number"
                    value={editingKey.priority ?? 0}
                    onChange={(e) => setEditingKey({ ...editingKey, priority: parseInt(e.target.value) || 0 })}
                    className="h-10 rounded-lg border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Daily Limit</Label>
                  <Input
                    type="number"
                    value={editingKey.daily_limit ?? 0}
                    onChange={(e) => setEditingKey({ ...editingKey, daily_limit: parseInt(e.target.value) || 0 })}
                    className="h-10 rounded-lg border-slate-200"
                    placeholder="0 = unlimited"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Monthly Limit</Label>
                  <Input
                    type="number"
                    value={editingKey.monthly_limit ?? 0}
                    onChange={(e) => setEditingKey({ ...editingKey, monthly_limit: parseInt(e.target.value) || 0 })}
                    className="h-10 rounded-lg border-slate-200"
                    placeholder="0 = unlimited"
                  />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingKey.is_backup || false}
                    onChange={(e) => setEditingKey({ ...editingKey, is_backup: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-purple-600"
                  />
                  <span className="text-sm font-medium text-slate-700">Backup Key</span>
                </label>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Notes</Label>
                <Textarea
                  value={editingKey.notes || ""}
                  onChange={(e) => setEditingKey({ ...editingKey, notes: e.target.value })}
                  className="rounded-lg border-slate-200 resize-none"
                  rows={2}
                  placeholder="Optional notes about this key"
                />
              </div>
              <DialogFooter className="pt-4 border-t border-slate-100">
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-lg">Cancel</Button>
                <Button onClick={handleSaveKey} className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
                  {isNew ? "Create Key" : "Save Changes"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
