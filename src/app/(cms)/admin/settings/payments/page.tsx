"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter 
} from "@/components/ui/dialog";
import { 
  CheckCircle, 
  XCircle, 
  Eye, 
  Image as ImageIcon, 
  Clock, 
  CreditCard, 
  User as UserIcon,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Edit,
  Save,
  Plus,
  Trash2,
  Settings
} from "lucide-react";
import { adminApi, planApi } from "@/lib/api";
import { toast } from "sonner";
import Image from "next/image";

interface Payment {
  id: number;
  user_id: string;
  plan_id: number;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  screenshot: string | null;
  created_at: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  plan?: {
    id: number;
    name: string;
    price: number;
  };
}

interface PaymentPlan {
  id: number;
  name: string;
  price: number;
  duration: number;
  description: string;
  features: string[];
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isPlanEditOpen, setIsPlanEditOpen] = useState(false);
  const [isPlanCreateOpen, setIsPlanCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationInfo | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('payments');
  
  // Plan management state
  const [newPlan, setNewPlan] = useState<Partial<PaymentPlan>>({
    name: "",
    price: 0,
    duration: 30,
    description: "",
    features: []
  });

  const fetchPayments = async (page = 1, status = 'all') => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(status !== 'all' && { status })
      });
      
      const response = await fetch(`/api/admin/payments?${params}`);
      const data = await response.json();
      
      console.log('[Payments] API Raw Response:', data); // Debug log
      
      // The backend returns { success: true, data: paginateObj } or { payments: [...] }
      if (data.data && data.data.data) {
        // Standard Laravel pagination: { data: { data: [...], current_page: 1, ... } }
        setPayments(data.data.data);
        setPagination({
          page: data.data.current_page,
          limit: data.data.per_page,
          total: data.data.total,
          totalPages: data.data.last_page
        });
      } else if (data.payments) {
        // Simple response: { payments: [...] }
        setPayments(data.payments);
        setPagination(undefined);
      } else if (Array.isArray(data)) {
        // Array response: [...]
        setPayments(data);
        setPagination(undefined);
      } else if (data.data && Array.isArray(data.data)) {
        // Nested array: { data: [...] }
        setPayments(data.data);
        setPagination(undefined);
      } else {
        console.warn("[Payments] Unexpected data format:", data);
        setPayments([]);
        setPagination(undefined);
      }
    } catch (error) {
      console.error("[Payments] Failed to fetch payments:", error);
      toast.error("Failed to load payment requests.");
      setPayments([]);
      setPagination(undefined);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentPlans = async () => {
    try {
      const response = await planApi.getAdminAll();
      console.log('[Plans] Admin API response:', response);
      
      // The API returns { plans: [...] } or { success: true, data: { plans: [...] } }
      let plans = [];
      const res = response as any;
      if (res && res.plans) {
        plans = res.plans;
      } else if (res && res.data && res.data.plans) {
        plans = res.data.plans;
      } else if (res && res.data && Array.isArray(res.data)) {
        plans = res.data;
      } else if (Array.isArray(res)) {
        plans = res;
      }
      
      if (plans.length > 0 || (res && res.plans)) {
        // Map duration_days to duration if needed by the UI
        const mappedPlans = plans.map((p: any) => ({
          ...p,
          duration: p.duration_days || p.duration,
          features: p.features || [] // Ensure features is an array
        }));
        setPaymentPlans(mappedPlans);
      } else {
        console.warn("[Plans] No plans found in response:", response);
      }
    } catch (error: any) {
      console.error("[Plans] Failed to fetch payment plans:", error);
      // Detailed toast for admin
      const errorMsg = error?.message || "Check backend connectivity";
      toast.error(`Failed to load payment plans: ${errorMsg}`);
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchPaymentPlans();
  }, []);

  useEffect(() => {
    if (activeTab === 'payments') {
      fetchPayments(currentPage, statusFilter);
    }
  }, [currentPage, statusFilter, activeTab]);

  const handleApprove = async () => {
    if (!selectedPayment) return;
    
    try {
      setIsSubmitting(true);
      await adminApi.approvePayment(selectedPayment.id);
      toast.success("Payment approved! User is now Premium.");
      setIsPreviewOpen(false);
      fetchPayments();
    } catch (error) {
      console.error("Failed to approve payment:", error);
      toast.error("Failed to approve payment request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedPayment) return;
    
    try {
      setIsSubmitting(true);
      await adminApi.rejectPayment(selectedPayment.id);
      toast.warning("Payment request rejected.");
      setIsPreviewOpen(false);
      fetchPayments(currentPage, statusFilter);
    } catch (error) {
      console.error("Failed to reject payment:", error);
      toast.error("Failed to reject payment request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePlan = async () => {
    if (!selectedPlan) return;
    
    try {
      setIsSubmitting(true);
      await planApi.update(selectedPlan.id, {
        ...selectedPlan,
        duration_days: selectedPlan.duration || 30
      });
      
      toast.success("Payment plan updated successfully.");
      setIsPlanEditOpen(false);
      fetchPaymentPlans();
    } catch (error: any) {
      console.error("Failed to update payment plan:", error);
      toast.error(error.message || "Failed to update payment plan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreatePlan = async () => {
    try {
      setIsSubmitting(true);
      await planApi.create({
        ...newPlan,
        duration_days: newPlan.duration || 30
      });
      
      toast.success("New payment plan created!");
      setIsPlanCreateOpen(false);
      setNewPlan({
        name: "",
        price: 0,
        duration: 30,
        description: "",
        features: []
      });
      fetchPaymentPlans();
    } catch (error: any) {
      console.error("Failed to create plan:", error);
      toast.error(error.message || "Failed to create plan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePlan = async (id: number) => {
    if (!confirm("Are you sure you want to delete this plan? This action cannot be undone.")) return;
    
    try {
      setIsSubmitting(true);
      await planApi.delete(id);
      toast.success("Plan deleted successfully.");
      fetchPaymentPlans();
    } catch (error: any) {
      console.error("Failed to delete plan:", error);
      toast.error(error.message || "Failed to delete plan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    setCurrentPage(1);
  };

  const columns: Column<Payment>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "student",
      header: "Student",
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{item.user?.name || "Unknown User"}</span>
          <span className="text-xs text-slate-500">{item.user?.email || item.user_id}</span>
        </div>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (item) => (
        <Badge variant="outline" className="bg-slate-50 text-slate-700">
          {item.plan?.name || `Plan #${item.plan_id}`}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (item) => (
        <span className="font-bold text-slate-900">
          ETB {(item.amount || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => {
        const variants = {
          pending: "warning",
          approved: "success",
          rejected: "destructive"
        } as const;
        return (
          <Badge variant={variants[item.status]} className="capitalize">
            {item.status}
          </Badge>
        );
      },
    },
    {
      key: "created_at",
      header: "Date",
      render: (item) => (
        <div className="flex items-center gap-1.5 text-slate-500 text-sm">
          <Clock className="h-3.5 w-3.5" />
          {new Date(item.created_at).toLocaleDateString()}
        </div>
      ),
    },
  ];

  const actions = [
    {
      label: "Review Proof",
      icon: Eye,
      onClick: (item: Payment) => {
        setSelectedPayment(item);
        setIsPreviewOpen(true);
      },
    },
  ];

  const getFullImageUrl = (path: string) => {
    if (!path) return "/placeholder-image.png";
    if (path.startsWith('http')) return path;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:8000';
    return `${baseUrl}/storage/${path}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Payment Management</h1>
        <p className="text-muted-foreground">
          Review payment requests and manage subscription plans.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="w-full overflow-x-auto pb-1">
        <TabsList className="inline-flex w-max min-w-full sm:min-w-0 gap-1">
          <TabsTrigger value="payments">Payment Requests</TabsTrigger>
          <TabsTrigger value="plans">Payment Plans</TabsTrigger>
        </TabsList>
        </div>

        <TabsContent value="payments" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-amber-50 border-amber-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-amber-800">Pending Approval</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-900">
                  {Array.isArray(payments) ? payments.filter(p => p.status === 'pending').length : 0}
                </div>
              </CardContent>
            </Card>
            <Card className="bg-green-50 border-green-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-green-800">Total Approved</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-900">
                  {Array.isArray(payments) ? payments.filter(p => p.status === 'approved').length : 0}
                </div>
              </CardContent>
            </Card>
            <Card className="bg-blue-50 border-blue-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-800">Total Processed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-900">
                  {Array.isArray(payments) ? payments.length : 0}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <Select value={statusFilter} onValueChange={handleStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <AdminDataTable
            title="Payment Requests"
            description="Verify student payment receipts to activate premium subscriptions."
            data={payments}
            columns={columns}
            actions={actions}
            loading={loading}
            onSearch={(q) => console.log('Search:', q)}
            emptyMessage="No payment requests found."
            pagination={pagination}
            onPageChange={handlePageChange}
          />

          {/* REVIEW DIALOG */}
          <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Review Payment Proof</DialogTitle>
                <DialogDescription>
                  Verify the screenshot before approving the premium upgrade.
                </DialogDescription>
              </DialogHeader>
              
              {selectedPayment && (
                <div className="space-y-4 py-2">
                  <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-100 text-sm">
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase font-bold">Student</p>
                      <p className="font-semibold">{selectedPayment.user?.name}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase font-bold">Plan</p>
                      <p className="font-semibold text-primary">{selectedPayment.plan?.name}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase font-bold">Amount Paid</p>
                      <p className="font-bold">ETB {(selectedPayment.amount || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase font-bold">Date</p>
                      <p className="font-semibold">{selectedPayment.created_at ? new Date(selectedPayment.created_at).toLocaleString() : 'N/A'}</p>
                    </div>
                  </div>

                  <div className="relative aspect-auto min-h-[300px] w-full bg-slate-200 rounded-lg overflow-hidden flex items-center justify-center border-2 border-slate-300 border-dashed">
                    {selectedPayment.screenshot ? (
                      <img 
                        src={getFullImageUrl(selectedPayment.screenshot)} 
                        alt="Payment Proof" 
                        className="max-h-[500px] w-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-6 text-slate-500">
                        <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-20" />
                        <p>No screenshot provided</p>
                      </div>
                    )}
                  </div>

                  <div className="bg-blue-50 p-3 rounded-lg flex gap-3 items-start border border-blue-100">
                    <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-blue-800 leading-relaxed">
                      <strong>Premium Upgrade:</strong> Approving this payment will immediately grant <strong>Premium</strong> status to the user and set their expiration date based on the plan duration.
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter className="flex sm:justify-between items-center mt-2 gap-2">
                <Button 
                  variant="destructive" 
                  className="gap-2" 
                  onClick={handleReject} 
                  disabled={isSubmitting || selectedPayment?.status !== 'pending'}
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setIsPreviewOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    className="gap-2 bg-green-600 hover:bg-green-700" 
                    onClick={handleApprove} 
                    disabled={isSubmitting || selectedPayment?.status !== 'pending'}
                  >
                    <CheckCircle className="h-4 w-4" />
                    {isSubmitting ? "Approving..." : "Approve & Upgrade"}
                  </Button>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="plans" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold">Manage Subscription Tiers</h2>
            <Button className="gap-2" onClick={() => setIsPlanCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create New Plan
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {paymentPlans.map((plan) => (
              <Card key={plan.id} className="relative overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <div className="text-2xl font-bold">ETB {plan.price}</div>
                  <CardDescription className="text-blue-100">
                    {plan.duration} days access
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  <p className="text-sm text-slate-600 mb-4">{plan.description}</p>
                  <ul className="space-y-2 mb-4">
                    {(Array.isArray(plan.features) ? plan.features : []).map((feature, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                    <div className="flex gap-2">
                      <Button 
                        className="flex-1 gap-2" 
                        variant="outline"
                        onClick={() => {
                          setSelectedPlan(plan);
                          setIsPlanEditOpen(true);
                        }}
                      >
                        <Edit className="h-4 w-4" />
                        Edit
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-slate-400 hover:text-destructive transition-colors"
                        onClick={() => handleDeletePlan(plan.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
        </TabsContent>
      </Tabs>

      {/* PLAN EDIT DIALOG */}
      <Dialog open={isPlanEditOpen} onOpenChange={setIsPlanEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Payment Plan</DialogTitle>
            <DialogDescription>
              Update the payment plan details and pricing.
            </DialogDescription>
          </DialogHeader>
          
          {selectedPlan && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="plan-name">Plan Name</Label>
                  <Input
                    id="plan-name"
                    value={selectedPlan.name}
                    onChange={(e) => setSelectedPlan({ ...selectedPlan, name: e.target.value })}
                    placeholder="e.g. Monthly Standard"
                  />
                </div>
                <div>
                  <Label htmlFor="plan-price">Price (ETB)</Label>
                  <Input
                    id="plan-price"
                    type="number"
                    value={selectedPlan.price || 0}
                    onChange={(e) => setSelectedPlan({ ...selectedPlan, price: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label htmlFor="plan-duration">Duration (days)</Label>
                  <Input
                    id="plan-duration"
                    type="number"
                    value={selectedPlan.duration || 0}
                    onChange={(e) => setSelectedPlan({ ...selectedPlan, duration: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="plan-description">Description</Label>
                <Input
                  id="plan-description"
                  value={selectedPlan.description}
                  onChange={(e) => setSelectedPlan({ ...selectedPlan, description: e.target.value })}
                  placeholder="Short summary of the plan"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setIsPlanEditOpen(false)}>
              Cancel
            </Button>
            <Button 
              className="gap-2" 
              onClick={handleUpdatePlan} 
              disabled={isSubmitting}
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PLAN CREATE DIALOG */}
      <Dialog open={isPlanCreateOpen} onOpenChange={setIsPlanCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Plan</DialogTitle>
            <DialogDescription>
              Launch a new premium subscription tier for your students.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="new-name">Plan Name</Label>
                <Input
                  id="new-name"
                  value={newPlan.name}
                  onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                  placeholder="e.g. Premium Access Pack"
                />
              </div>
              <div>
                <Label htmlFor="new-price">Price (ETB)</Label>
                <Input
                  id="new-price"
                  type="number"
                  value={newPlan.price || 0}
                  onChange={(e) => setNewPlan({ ...newPlan, price: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label htmlFor="new-duration">Duration (days)</Label>
                <Input
                  id="new-duration"
                  type="number"
                  value={newPlan.duration || 0}
                  onChange={(e) => setNewPlan({ ...newPlan, duration: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="new-description">Description</Label>
              <Input
                id="new-description"
                value={newPlan.description}
                onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })}
                placeholder="What do students get with this plan?"
              />
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setIsPlanCreateOpen(false)}>
              Cancel
            </Button>
            <Button 
              className="gap-2 bg-primary hover:bg-primary/90" 
              onClick={handleCreatePlan} 
              disabled={isSubmitting || !newPlan.name}
            >
              <CheckCircle className="h-4 w-4" />
              {isSubmitting ? "Creating..." : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
