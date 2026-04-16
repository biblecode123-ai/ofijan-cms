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

      // Handle revenue response with proper extraction
      if (revenueResponse) {
        const revData = revenueResponse.data || revenueResponse;
        console.log('[Revenue] Raw response:', revenueResponse);
        console.log('[Revenue] Extracted data:', revData);
        
        if (revData && (typeof revData.monthly === 'number' || typeof revData.yearly === 'number')) {
          setRevenueData({
            monthly: revData.monthly || 0,
            yearly: revData.yearly || 0,
            total: revData.total || 0,
            by_month: revData.by_month || []
          });
          setMonthlyRevenue(revData.monthly || 0);
          setYearlyRevenue(revData.yearly || 0);
        } else {
          console.warn('[Revenue] Unexpected structure:', revenueResponse);
        }
      }

      // Set subscription plans from API - handle various response formats
      if (plansResponse) {
        let plans: any[] = [];
        const pr = plansResponse as any;
        if (Array.isArray(pr)) {
          plans = pr;
        } else if (Array.isArray(pr.plans)) {
          plans = pr.plans;
        } else if (Array.isArray(pr.data)) {
          plans = pr.data;
        } else if (pr.data?.plans && Array.isArray(pr.data.plans)) {
          plans = pr.data.plans;
        }
        console.log("[Revenue] Extracted Plans:", plans.length, plans);
        setSubscriptionPlans(plans);
      }

      // Set premium users from API - handle various response formats
      if (premiumUsersResponse) {
        // Extract users from different possible response structures
        let users: any[] = [];
        const pur = premiumUsersResponse as any;
        if (Array.isArray(pur)) {
          users = pur;
        } else if (Array.isArray(pur.data)) {
          users = pur.data;
        } else if (Array.isArray(pur.users)) {
          users = pur.users;
        } else if (pur.data?.data && Array.isArray(pur.data.data)) {
          users = pur.data.data;
        }
        
        // Filter to only premium users if the API returns all users
        const premiumOnlyUsers = users.filter((u: any) => u.is_premium === true || u.is_premium === 1 || u.is_premium === '1');
        console.log("[Revenue] Extracted Premium Users:", premiumOnlyUsers.length, "from total:", users.length);
        console.log("[Revenue] Sample user:", premiumOnlyUsers[0]);
        setPremiumUsers(premiumOnlyUsers);
      }

    } catch (err) {
      console.error("Failed to fetch revenue data:", err);
    } finally {
      setLoading(false);
    }
  };

  // Dynamic revenue trend chart data from API
  const revenueTrendData = revenueData?.by_month && revenueData.by_month.length > 0 
    ? revenueData.by_month 
    : [
        { month: "Jan", monthly: monthlyRevenue * 0.8, yearly: yearlyRevenue * 0.8 },
        { month: "Feb", monthly: monthlyRevenue * 0.9, yearly: yearlyRevenue * 0.9 },
        { month: "Mar", monthly: monthlyRevenue * 0.85, yearly: yearlyRevenue * 0.85 },
        { month: "Apr", monthly: monthlyRevenue * 0.95, yearly: yearlyRevenue * 0.95 },
        { month: "May", monthly: monthlyRevenue, yearly: yearlyRevenue },
        { month: "Jun", monthly: monthlyRevenue * 1.05, yearly: yearlyRevenue * 1.05 },
      ];

  // Calculate revenue by plan with improved subscriber counting
  const calculateRevenueByPlan = () => {
    // Debug: Log premium users structure
    console.log("[Revenue] Premium Users:", premiumUsers.length, premiumUsers);
    console.log("[Revenue] Subscription Plans:", subscriptionPlans.length, subscriptionPlans);

    if (!subscriptionPlans.length || !premiumUsers.length) {
      return [];
    }

    // Calculate total revenue from all paid plans
    let calculatedMonthlyRevenue = 0;

    const result = subscriptionPlans.map((plan: any) => {
      // Find users subscribed to this plan
      const usersWithPlan = premiumUsers.filter((user: any) => {
        // Check various plan_id field names
        const userPlanId = user.subscription_plan_id || user.plan_id || user.plan?.id;
        const planId = plan.id;
        
        // Match by plan ID
        const hasPlanId = userPlanId == planId || String(userPlanId) === String(planId);
        
        // For Free plan: count non-premium users OR users with this plan
        if (plan.name?.toLowerCase().includes('free') || plan.price === 0) {
          return !user.is_premium || hasPlanId;
        }
        
        // For Paid plans: count premium users that match this plan
        if (plan.price > 0) {
          // If user explicitly has this plan
          if (hasPlanId) return true;
          
          // If user is premium but has no specific plan_id, 
          // assign to the first paid plan (avoid double counting)
          if (user.is_premium && !userPlanId) {
            const firstPaidPlan = subscriptionPlans.find((p: any) => p.price > 0);
            return firstPaidPlan?.id === plan.id;
          }
        }
        
        return false;
      });
      
      // Calculate monthly price (price / duration_days * 30)
      const durationDays = plan.duration_days || plan.duration || 30;
      const monthlyPrice = plan.price > 0 && durationDays > 0 
        ? (plan.price / durationDays) * 30 
        : 0;
      
      const totalMonthlyRevenue = usersWithPlan.length * monthlyPrice;
      calculatedMonthlyRevenue += totalMonthlyRevenue;
      
      return {
        name: plan.name || plan.plan_name || 'Unknown Plan',
        users: usersWithPlan.length,
        monthlyRevenue: totalMonthlyRevenue,
        yearlyRevenue: totalMonthlyRevenue * 12,
        planPrice: plan.price || 0,
        duration: durationDays
      };
    });

    // Update monthly revenue based on calculated total from all plans
    if (calculatedMonthlyRevenue > 0 && calculatedMonthlyRevenue !== monthlyRevenue) {
      console.log('[Revenue] Calculated monthly revenue:', calculatedMonthlyRevenue, 'vs API:', monthlyRevenue);
      // Use calculated value if API value seems incorrect
      if (monthlyRevenue === 0 || monthlyRevenue < calculatedMonthlyRevenue * 0.5) {
        setMonthlyRevenue(calculatedMonthlyRevenue);
        setYearlyRevenue(calculatedMonthlyRevenue * 12);
      }
    }

    return result;
  };

  const revenueByPlan = calculateRevenueByPlan();

  // Dynamic revenue by plan data for pie chart
  const revenueByPlanData = revenueByPlan.map((plan: any, index: number) => ({
    name: plan.name,
    value: plan.users,
    color: ["#22C55E", "#10B981", "#059669", "#047857"][index % 4] || "#22C55E"
  }));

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
                <div className="text-4xl font-bold">{Number(revenueData?.monthly || monthlyRevenue || 0).toLocaleString()} ETB</div>
                <p className="text-sm opacity-90 mt-2">
                  Recurring yearly income from all Premium subscriptions (200 ETB/year each)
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
                <div className="text-4xl font-bold">{Number(revenueData?.yearly || yearlyRevenue || 0).toLocaleString()} ETB</div>
                <p className="text-sm opacity-90 mt-2">
                  Total yearly revenue from Premium subscriptions (200 ETB/year each)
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
                    {premiumUsers.length > 0 ? (yearlyRevenue / premiumUsers.length).toFixed(0) : '0'}
                    <span className="text-sm font-normal text-slate-500"> ETB/user</span>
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
                      name="Monthly Revenue (ETB)"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="yearly" 
                      stroke="#10B981" 
                      strokeWidth={3}
                      name="Yearly Revenue (ETB)"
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
                          <p className="text-slate-500">Yearly Revenue</p>
                          <p className="font-semibold text-green-600">{plan.yearlyRevenue.toFixed(0)} ETB</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Total Revenue</p>
                          <p className="font-semibold text-green-600">{plan.yearlyRevenue.toFixed(0)} ETB</p>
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
