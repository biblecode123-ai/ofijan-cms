"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  Award, 
  ArrowLeft,
  DollarSign,
  Calendar,
  Users,
  CreditCard,
  BarChart3,
  PieChart
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { adminApi, planApi } from "@/lib/api";

export default function RevenuePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [revenueData, setRevenueData] = useState<any>(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState(0);
  const [yearlyRevenue, setYearlyRevenue] = useState(0);
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  const [premiumUsers, setPremiumUsers] = useState<any[]>([]);

  useEffect(() => {
    fetchRevenueData();
  }, []);

  const fetchRevenueData = async () => {
    try {
      setLoading(true);

      // Fetch real data from API
      const [revenueResponse, premiumUsersResponse, plansResponse] = await Promise.all([
        adminApi.getRevenue().catch(() => null),
        adminApi.getPremiumUsers({ limit: 1000 }).catch(() => null),
        planApi.getAdminAll().catch(() => null),
      ]);

      // Set revenue data from API
      if (revenueResponse) {
        setRevenueData(revenueResponse);
        setMonthlyRevenue(revenueResponse.monthly || 0);
        setYearlyRevenue(revenueResponse.yearly || 0);
      }

      // Set subscription plans from API
      if (plansResponse?.plans) {
        setSubscriptionPlans(plansResponse.plans);
      }

      // Set premium users from API
      if (premiumUsersResponse?.data) {
        setPremiumUsers(premiumUsersResponse.data);
      }

    } catch (err) {
      console.error("Failed to fetch revenue data:", err);
    } finally {
      setLoading(false);
    }
  };

  // Dynamic revenue trend chart data from API
  const revenueTrendData = revenueData?.by_month || [
    { month: "Current", monthly: revenueData?.monthly || 0, yearly: revenueData?.yearly || 0 },
  ];

  // Dynamic revenue by plan data based on real subscription data
  const revenueByPlanData = revenueByPlan.map((plan: any, index: number) => ({
    name: plan.name,
    value: plan.users,
    color: ["#22C55E", "#10B981", "#059669", "#047857"][index % 4] || "#22C55E"
  }));

  // Calculate revenue by plan
  const calculateRevenueByPlan = () => {
    return subscriptionPlans.map((plan: any) => {
      const usersWithPlan = premiumUsers.filter((user: any) => 
        user.subscription_plan_id === plan.id || user.plan_id === plan.id
      );
      const monthlyPrice = (plan.price / plan.duration_days) * 30;
      const totalMonthlyRevenue = usersWithPlan.length * monthlyPrice;
      
      return {
        name: plan.name,
        users: usersWithPlan.length,
        monthlyRevenue: totalMonthlyRevenue,
        yearlyRevenue: totalMonthlyRevenue * 12,
        planPrice: plan.price,
        duration: plan.duration_days
      };
    });
  };

  const revenueByPlan = calculateRevenueByPlan();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push('/admin/dashboard')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Revenue Details</h1>
            <p className="text-slate-500">View detailed revenue analytics and breakdown</p>
          </div>
        </div>
        <Button onClick={fetchRevenueData} variant="outline">
          <TrendingUp className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading revenue data...</p>
        </div>
      ) : (
        <>
          {/* Revenue Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="rounded-xl border-0 shadow-sm bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Monthly Revenue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold">${Number(revenueData?.monthly || monthlyRevenue || 0).toLocaleString()}</div>
                <p className="text-sm opacity-90 mt-2">
                  Recurring monthly income from all active subscriptions
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 shadow-sm bg-gradient-to-br from-[#10B981] to-[#059669] text-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  Yearly Revenue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold">${Number(revenueData?.yearly || yearlyRevenue || 0).toLocaleString()}</div>
                <p className="text-sm opacity-90 mt-2">
                  Projected annual revenue based on current monthly income
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Revenue Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="rounded-xl border-0 shadow-sm bg-white p-6">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <Users className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Premium Users</p>
                  <p className="text-2xl font-bold text-slate-900">{premiumUsers.length}</p>
                </div>
              </div>
            </Card>

            <Card className="rounded-xl border-0 shadow-sm bg-white p-6">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CreditCard className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Avg. Revenue/User</p>
                  <p className="text-2xl font-bold text-slate-900">
                    ${premiumUsers.length > 0 ? (monthlyRevenue / premiumUsers.length).toFixed(2) : '0.00'}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="rounded-xl border-0 shadow-sm bg-white p-6">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center">
                  <Calendar className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Active Plans</p>
                  <p className="text-2xl font-bold text-slate-900">{subscriptionPlans.length}</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Revenue Trend Chart */}
          <Card className="rounded-xl border-0 shadow-sm bg-white">
            <CardHeader className="border-b border-slate-50">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-slate-600" />
                Revenue Trend (Last 6 Months)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" stroke="#64748b" />
                    <YAxis stroke="#64748b" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#ffffff', 
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px'
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="monthly" 
                      stroke="#22C55E" 
                      strokeWidth={3}
                      name="Monthly Revenue ($)"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="yearly" 
                      stroke="#10B981" 
                      strokeWidth={3}
                      name="Yearly Revenue ($)"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Revenue by Plan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="rounded-xl border-0 shadow-sm bg-white">
              <CardHeader className="border-b border-slate-50">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <PieChart className="h-5 w-5 text-slate-600" />
                  Revenue by Plan
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={revenueByPlanData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }: { name: string; percent: number }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {revenueByPlanData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 shadow-sm bg-white">
              <CardHeader className="border-b border-slate-50">
                <CardTitle className="text-lg font-semibold">Revenue Breakdown by Plan</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {revenueByPlan.map((plan: any) => (
                    <div key={plan.name} className="p-4 bg-slate-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-slate-900">{plan.name}</h4>
                        <span className="text-sm text-slate-500">{plan.users} users</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-slate-500">Monthly Revenue</p>
                          <p className="font-semibold text-green-600">${plan.monthlyRevenue.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Yearly Revenue</p>
                          <p className="font-semibold text-green-600">${plan.yearlyRevenue.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
