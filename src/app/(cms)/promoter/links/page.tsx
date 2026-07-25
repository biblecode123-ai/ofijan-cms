"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Link2, Copy, Plus, ExternalLink, Globe, RefreshCw, AlertTriangle,
  QrCode, Share2, MessageCircle, Send, Smartphone,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ReferralLink {
  id: string;
  campaign: string;
  code: string;
  url: string;
  clicks_count?: number;
  conversions_count?: number;
  is_active: boolean;
  created_at: string;
}

export default function PromoterLinksPage() {
  const [copied, setCopied] = useState<string | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [showShareFor, setShowShareFor] = useState<string | null>(null);

  const { data: links, isLoading, error, refetch } = useQuery<ReferralLink[]>({
    queryKey: ["promoter", "links"],
    queryFn: () => fetchApi<ReferralLink[]>("/affiliate/links"),
    staleTime: 60 * 1000,
  });

  const handleCopy = async (url: string, id: string) => {
    try { await navigator.clipboard.writeText(url); setCopied(id); toast.success("Link copied!"); setTimeout(() => setCopied(null), 2000); }
    catch { toast.error("Failed to copy"); }
  };

  if (isLoading) return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <Skeleton className="h-8 w-48 mb-2" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16" /></CardContent></Card>)}
      </div>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <AlertTriangle className="h-8 w-8 text-red-400" />
      <p className="font-bold text-slate-900">Failed to load referral links</p>
      <Button onClick={() => refetch()} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );

  const totalClicks = links?.reduce((s, l) => s + (l.clicks_count || 0), 0) || 0;
  const totalSignups = links?.reduce((s, l) => s + (l.conversions_count || 0), 0) || 0;
  const convRate = totalClicks > 0 ? Math.round((totalSignups / totalClicks) * 100) : 0;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link2 className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Referral Links</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Create and manage your unique referral links</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{links?.length || 0}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Links</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{totalClicks.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Clicks</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-slate-900">{totalSignups.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Signups</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-2xl font-extrabold text-emerald-600">{convRate}%</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Conversion Rate</p></CardContent></Card>
      </div>

      {/* Links List */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Referral Links</CardTitle>
          <CardDescription>Your campaign-specific referral links with performance stats</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!links?.length ? (
            <div className="text-center py-12 text-sm text-slate-400">
              <Link2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              No referral links yet. Create one to start tracking your referrals.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {links.map((link) => {
                const linkUrl = link.url || `https://ofijan.com/register?ref=${link.code}`;
                const encodedUrl = encodeURIComponent(linkUrl);
                return (
                  <div key={link.id} className="p-4 hover:bg-slate-50/50 transition-colors">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Globe className="h-4 w-4 text-[#594fb6]" />
                          <h3 className="font-semibold text-slate-900 text-sm">{link.campaign || "Referral Link"}</h3>
                          <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600 border-slate-200">{link.code}</Badge>
                          <Badge variant="outline" className={cn("text-[10px]", link.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-200")}>
                            {link.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <code className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-600 truncate max-w-[240px] sm:max-w-[300px]">{linkUrl}</code>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleCopy(linkUrl, link.id)} title="Copy link">
                            <Copy className={cn("h-3.5 w-3.5", copied === link.id ? "text-emerald-500" : "text-slate-400")} />
                          </Button>
                          <a href={linkUrl} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-[#594fb6] transition-colors p-1">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          {/* QR Code Button */}
                          <Button variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => setQrFor(qrFor === link.id ? null : link.id)}
                            title="Show QR Code">
                            <QrCode className={cn("h-3.5 w-3.5", qrFor === link.id ? "text-[#594fb6]" : "text-slate-400")} />
                          </Button>
                          {/* Share Button */}
                          <Button variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => setShowShareFor(showShareFor === link.id ? null : link.id)}
                            title="Share">
                            <Share2 className={cn("h-3.5 w-3.5", showShareFor === link.id ? "text-[#594fb6]" : "text-slate-400")} />
                          </Button>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-center"><p className="text-sm font-bold text-slate-900">{link.clicks_count || 0}</p><p className="text-[9px] text-slate-400 uppercase tracking-wider">Clicks</p></div>
                        <div className="text-center"><p className="text-sm font-bold text-slate-900">{link.conversions_count || 0}</p><p className="text-[9px] text-slate-400 uppercase tracking-wider">Signups</p></div>
                      </div>
                    </div>

                    {/* QR Code Section */}
                    {qrFor === link.id && (
                      <div className="mt-3 p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-4">
                        <div className="shrink-0 bg-white p-2 rounded-lg shadow-sm">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodedUrl}`}
                            alt={`QR code for ${link.code}`}
                            className="w-[120px] h-[120px]"
                            width={120}
                            height={120}
                          />
                        </div>
                        <div className="text-xs text-slate-500">
                          <p className="font-semibold text-slate-700 mb-1">Scan to share</p>
                          <p>Students can scan this QR code with their phone camera to open the registration page with your referral code pre-filled.</p>
                          <Button variant="outline" size="sm" className="mt-2 h-7 text-xs rounded-lg"
                            onClick={() => handleCopy(linkUrl, `qr-${link.id}`)}>
                            <Copy className="h-3 w-3 mr-1" /> Copy Link
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Share Buttons */}
                    {showShareFor === link.id && (
                      <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-100 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-1">Share via:</span>
                        <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs border-slate-200" asChild>
                          <a href={`https://telegram.me/share/url?url=${encodedUrl}&text=Join%20Ofijan%20using%20my%20referral%20link!`}
                            target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-3.5 w-3.5 mr-1.5 text-blue-500" /> Telegram
                          </a>
                        </Button>
                        <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs border-slate-200" asChild>
                          <a href={`https://wa.me/?text=${encodedUrl}`}
                            target="_blank" rel="noopener noreferrer">
                            <Smartphone className="h-3.5 w-3.5 mr-1.5 text-emerald-500" /> WhatsApp
                          </a>
                        </Button>
                        <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs border-slate-200" asChild>
                          <a href={`mailto:?subject=Join%20Ofijan&body=Join%20Ofijan%20using%20my%20referral%20link%3A%20${encodedUrl}`}>
                            <Send className="h-3.5 w-3.5 mr-1.5 text-slate-500" /> Email
                          </a>
                        </Button>
                        <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs border-slate-200"
                          onClick={() => {
                            if (navigator.share) {
                              navigator.share({ title: "Join Ofijan", text: "Join Ofijan using my referral link!", url: linkUrl });
                            } else {
                              handleCopy(linkUrl, `share-${link.id}`);
                            }
                          }}>
                          <Share2 className="h-3.5 w-3.5 mr-1.5 text-[#594fb6]" /> More
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
