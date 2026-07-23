"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type Competitor, type CompetitorFeature, type PricingPlan, type CompetitorProduct, type AIInsight, type CompetitorReview, type CompetitorSocialAccount, type CompetitorContent, type CompetitorCampaign } from "@/lib/api";
import { Building2, Globe, MapPin, Calendar, DollarSign, Users, Target, RefreshCw, ArrowLeft, TrendingUp, Tags, Star, BrainCircuit, Radio, Newspaper, Telescope } from "lucide-react";
import Link from "next/link";

export default function CompetitorDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [competitor, setCompetitor] = useState<Competitor | null>(null);
  const [features, setFeatures] = useState<CompetitorFeature[]>([]);
  const [pricing, setPricing] = useState<PricingPlan[]>([]);
  const [products, setProducts] = useState<CompetitorProduct[]>([]);
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [reviews, setReviews] = useState<CompetitorReview[]>([]);
  const [social, setSocial] = useState<CompetitorSocialAccount[]>([]);
  const [content, setContent] = useState<CompetitorContent[]>([]);
  const [campaigns, setCampaigns] = useState<CompetitorCampaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (id) fetchAll(); }, [id]);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [c, f, p, pr, i, r, s, ct, ca] = await Promise.all([
         competitorApi.getById(String(id)),
         competitorApi.getFeatures(String(id)).catch(() => []),
         competitorApi.getPricingPlans(String(id)).catch(() => []),
         competitorApi.getProducts(String(id)).catch(() => []),
         competitorApi.getAIInsights(String(id)).catch(() => []),
         competitorApi.getReviews(id as any).catch(() => []),
         competitorApi.getSocialAccounts(id as any).catch(() => []),
         competitorApi.getContentItems(id as any).catch(() => []),
         competitorApi.getCampaigns(id as any).catch(() => []),
      ]);
      setCompetitor(c);
      setFeatures(Array.isArray(f) ? f : []);
      setPricing(Array.isArray(p) ? p : []);
      setProducts(Array.isArray(pr) ? pr : []);
      setInsights(Array.isArray(i) ? i : []);
      setReviews(Array.isArray(r) ? r : []);
      setSocial(Array.isArray(s) ? s : []);
      setContent(Array.isArray(ct) ? ct : []);
      setCampaigns(Array.isArray(ca) ? ca : []);
    } catch (err: any) {
      toast.error("Failed to load competitor data");
    } finally { setLoading(false); }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!competitor) {
    return <div className="text-center py-16 text-slate-400">Competitor not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/competitors/list">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-lg">
              {competitor.name?.charAt(0) || "?"}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{competitor.name}</h1>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                {competitor.business_model && <span>{competitor.business_model}</span>}
                {competitor.category && <Badge variant="outline" className="text-[10px]">{competitor.category.name}</Badge>}
              </div>
            </div>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={fetchAll}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Founded", value: competitor.founded_year || "-", icon: Calendar },
          { label: "Headquarters", value: competitor.headquarters || "-", icon: MapPin },
          { label: "Employees", value: competitor.employee_count || "-", icon: Users },
          { label: "Funding", value: competitor.funding_stage || "-", icon: DollarSign },
        ].map((s, i) => (
          <Card key={i} className="border-slate-200/60 shadow-sm">
            <CardContent className="py-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-slate-50">
                <s.icon className="h-4 w-4 text-slate-500" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">{s.label}</p>
                <p className="text-sm font-semibold text-slate-800">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="features" className="space-y-4">
        <TabsList className="bg-slate-100 p-1 rounded-xl">
          <TabsTrigger value="features" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Tags className="h-3.5 w-3.5 mr-1.5" />Features ({features.length})
          </TabsTrigger>
          <TabsTrigger value="pricing" className="rounded-lg data-[state=active]:bg-white text-xs">
            <DollarSign className="h-3.5 w-3.5 mr-1.5" />Pricing ({pricing.length})
          </TabsTrigger>
          <TabsTrigger value="products" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Target className="h-3.5 w-3.5 mr-1.5" />Products ({products.length})
          </TabsTrigger>
          <TabsTrigger value="insights" className="rounded-lg data-[state=active]:bg-white text-xs">
            <BrainCircuit className="h-3.5 w-3.5 mr-1.5" />Insights ({insights.length})
          </TabsTrigger>
          <TabsTrigger value="reviews" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Star className="h-3.5 w-3.5 mr-1.5" />Reviews ({reviews.length})
          </TabsTrigger>
          <TabsTrigger value="social" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Radio className="h-3.5 w-3.5 mr-1.5" />Social ({social.length})
          </TabsTrigger>
          <TabsTrigger value="content" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Newspaper className="h-3.5 w-3.5 mr-1.5" />Content ({content.length})
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="rounded-lg data-[state=active]:bg-white text-xs">
            <Telescope className="h-3.5 w-3.5 mr-1.5" />Campaigns ({campaigns.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="features">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Feature Comparison</CardTitle></CardHeader>
            <CardContent>
              {features.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No features recorded.</p> : (
                <div className="space-y-2">
                  {features.map((f) => (
                    <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div>
                        <p className="font-semibold text-sm text-slate-800">{f.feature_name}</p>
                        {f.feature_category && <p className="text-xs text-slate-400">{f.feature_category}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={f.is_supported ? "default" : "secondary"} className="text-[10px]">
                          {f.is_supported ? "Supported" : "Not Supported"}
                        </Badge>
                        {f.support_quality && <Badge variant="outline" className="text-[10px]">{f.support_quality}</Badge>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pricing">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Pricing Plans</CardTitle></CardHeader>
            <CardContent>
              {pricing.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No pricing plans recorded.</p> : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {pricing.map((p) => (
                    <Card key={p.id} className={`border ${p.is_popular ? "border-[#594fb6] ring-1 ring-[#594fb6]/20" : "border-slate-200"}`}>
                      <CardContent className="pt-6">
                        {p.is_popular && <Badge className="bg-[#594fb6] text-white mb-2 text-[10px]">Popular</Badge>}
                        <h3 className="font-bold text-slate-900">{p.plan_name}</h3>
                        <div className="mt-2">
                          {p.price_monthly && <p className="text-2xl font-bold text-slate-900">${p.price_monthly}<span className="text-sm font-normal text-slate-400">/mo</span></p>}
                          {p.price_yearly && <p className="text-sm text-slate-400">${p.price_yearly}/yr</p>}
                        </div>
                        {p.description && <p className="text-xs text-slate-500 mt-2">{p.description}</p>}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Products</CardTitle></CardHeader>
            <CardContent>
              {products.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No products recorded.</p> : (
                <div className="space-y-2">
                  {products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div>
                        <p className="font-semibold text-sm text-slate-800">{p.product_name}</p>
                        {p.product_type && <p className="text-xs text-slate-400">{p.product_type}</p>}
                      </div>
                      {p.launch_date && <span className="text-xs text-slate-400">Launched: {new Date(p.launch_date).toLocaleDateString()}</span>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">AI Insights</CardTitle></CardHeader>
            <CardContent>
              {insights.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No insights generated.</p> : (
                <div className="space-y-3">
                  {insights.map((i) => (
                    <div key={i.id} className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-start justify-between mb-2">
                        <Badge variant="outline" className="text-[10px]">{i.insight_type || "General"}</Badge>
                        {i.confidence_score && <span className="text-[10px] font-bold text-slate-400">{Math.round(i.confidence_score * 100)}%</span>}
                      </div>
                      <p className="font-semibold text-sm text-slate-800">{i.title}</p>
                      <p className="text-xs text-slate-500 mt-1">{i.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reviews">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Reviews</CardTitle></CardHeader>
            <CardContent>
              {reviews.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No reviews recorded.</p> : (
                <div className="space-y-3">
                  {reviews.map((r) => (
                    <div key={r.id} className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="flex">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "text-yellow-400 fill-yellow-400" : "text-slate-300"}`} />
                            ))}
                          </div>
                          {r.reviewer_name && <span className="text-xs text-slate-400">by {r.reviewer_name}</span>}
                        </div>
                        {r.source && <Badge variant="outline" className="text-[10px]">{r.source}</Badge>}
                      </div>
                      {r.title && <p className="font-semibold text-sm text-slate-800">{r.title}</p>}
                      {r.content && <p className="text-xs text-slate-500 mt-1">{r.content}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="social">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Social Media Accounts</CardTitle></CardHeader>
            <CardContent>
              {social.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No social accounts tracked.</p> : (
                <div className="space-y-2">
                  {social.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="text-[10px] w-20 justify-center">{s.platform}</Badge>
                        <span className="text-sm font-medium text-slate-800">{s.handle}</span>
                      </div>
                      {s.followers_count !== undefined && s.followers_count !== null && (
                        <span className="text-xs text-slate-400">{s.followers_count.toLocaleString()} followers</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="content">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Content Monitor</CardTitle></CardHeader>
            <CardContent>
              {content.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No content tracked.</p> : (
                <div className="space-y-2">
                  {content.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm text-slate-800">{c.title}</p>
                        {c.content_type && <Badge variant="outline" className="text-[10px]">{c.content_type}</Badge>}
                      </div>
                      {c.summary && <p className="text-xs text-slate-500 mt-1">{c.summary}</p>}
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400">
                        {c.published_at && <span>{new Date(c.published_at).toLocaleDateString()}</span>}
                        {c.engagement_count !== undefined && c.engagement_count !== null && <span>{c.engagement_count} engagements</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="campaigns">
          <Card className="border-slate-200/60 shadow-sm">
            <CardHeader><CardTitle className="text-base">Marketing Campaigns</CardTitle></CardHeader>
            <CardContent>
              {campaigns.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No campaigns tracked.</p> : (
                <div className="space-y-2">
                  {campaigns.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm text-slate-800">{c.campaign_name}</p>
                        <Badge variant={c.is_active ? "default" : "secondary"} className="text-[10px]">{c.is_active ? "Active" : "Inactive"}</Badge>
                      </div>
                      {c.description && <p className="text-xs text-slate-500 mt-1">{c.description}</p>}
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-400">
                        {c.campaign_type && <span>{c.campaign_type}</span>}
                        {c.start_date && <span>From: {new Date(c.start_date).toLocaleDateString()}</span>}
                        {c.end_date && <span>To: {new Date(c.end_date).toLocaleDateString()}</span>}
                        {c.budget && <span>Budget: {c.budget}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
