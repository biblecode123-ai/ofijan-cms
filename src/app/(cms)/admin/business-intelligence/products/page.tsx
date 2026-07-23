"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { competitorApi, type Competitor, type CompetitorProduct } from "@/lib/api";
import { Package, RefreshCw, ExternalLink } from "lucide-react";
import Link from "next/link";

export default function BIProductsPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [products, setProducts] = useState<{ competitor: Competitor; products: CompetitorProduct[] }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const compData = await competitorApi.getAll();
      const comps = Array.isArray(compData) ? compData : [];
      setCompetitors(comps);

      const prodResults = await Promise.all(
        comps.map(async (c) => {
          try {
            const p = await competitorApi.getProducts(c.id);
            return { competitor: c, products: Array.isArray(p) ? p : [] };
          } catch {
            return { competitor: c, products: [] };
          }
        })
      );
      setProducts(prodResults.filter(r => r.products.length > 0));
    } catch {
      toast.error("Failed to load products data");
    } finally { setLoading(false); }
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-purple-500" />
            <h1 className="text-2xl font-bold text-slate-900">Products & Apps</h1>
          </div>
          <p className="text-slate-500 mt-1">Track competitor products and applications.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {products.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No products or apps tracked yet.</CardContent></Card>
      ) : (
        <div className="space-y-6">
          {products.map(({ competitor, products: prods }) => (
            <Card key={competitor.id} className="border-slate-200/60 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">
                      {competitor.name?.charAt(0) || "?"}
                    </div>
                    <CardTitle className="text-base">{competitor.name}</CardTitle>
                    <Badge variant="outline" className="text-[10px]">{prods.length} product{prods.length !== 1 ? "s" : ""}</Badge>
                  </div>
                  <Link href={`/admin/competitors/${competitor.id}`}>
                    <Button variant="ghost" size="sm">
                      <ExternalLink className="h-4 w-4 mr-1" /> Details
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {prods.map((p) => (
                    <div key={p.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                      <p className="font-semibold text-sm text-slate-800">{p.name}</p>
                      {p.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>}
                      {p.category && <Badge variant="outline" className="text-[10px] mt-2">{p.category}</Badge>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
