"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  ExternalLink
} from "lucide-react";
import { adminApi } from "@/lib/api";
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

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const response = await adminApi.getAllPayments();
      // Adjusting based on standard Laravel resource wrap or direct array
      const data = response.payments || response;
      setPayments(data || []);
    } catch (error) {
      console.error("Failed to fetch payments:", error);
      toast.error("Failed to load payment requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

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
      fetchPayments();
    } catch (error) {
      console.error("Failed to reject payment:", error);
      toast.error("Failed to reject payment request.");
    } finally {
      setIsSubmitting(false);
    }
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
          ETB {item.amount.toLocaleString()}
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
        <h1 className="text-3xl font-bold tracking-tight">Payment Approval</h1>
        <p className="text-muted-foreground">
          Review manual payment screenshots and grant premium access to students.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-amber-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-800">Pending Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">
              {payments.filter(p => p.status === 'pending').length}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-green-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-800">Total Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">
              {payments.filter(p => p.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-800">Total Processed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">
              {payments.length}
            </div>
          </CardContent>
        </Card>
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
                  <p className="font-bold">ETB {selectedPayment.amount.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-[10px] uppercase font-bold">Date</p>
                  <p className="font-semibold">{new Date(selectedPayment.created_at).toLocaleString()}</p>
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
    </div>
  );
}
