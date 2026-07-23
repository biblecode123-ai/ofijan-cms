"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { blueprintApi, type Blueprint } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Loader2,
  XCircle,
  Info
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

interface ValidationError {
  id: string;
  level: 'error' | 'warning';
  message: string;
  item?: any;
}

export default function BlueprintValidation() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    runValidation();
  }, [blueprintId]);

  const runValidation = async () => {
    try {
      setLoading(true);
      const res = await blueprintApi.getById(blueprintId);
      const bp = res as any;
      setBlueprint(bp);

      const validationErrors: ValidationError[] = [];
      const areas = bp.areas || [];

      if (areas.length === 0) {
        validationErrors.push({ id: 'empty', level: 'error', message: "Blueprint contains no courses/areas." });
      }

      areas.forEach((area: any, areaIdx: number) => {
        if (!area.name) {
          validationErrors.push({ id: `area-${areaIdx}-name`, level: 'error', message: `Course at index ${areaIdx} is missing a name.` });
        }
        
        const competencies = area.competencies || [];
        if (competencies.length === 0) {
          validationErrors.push({ id: `area-${areaIdx}-empty`, level: 'warning', message: `Course ${safeRender(area.name)} has no chapters mapped.` });
        }

        competencies.forEach((comp: any, compIdx: number) => {
          if (!comp.name) {
            validationErrors.push({ id: `comp-${areaIdx}-${compIdx}-name`, level: 'error', message: `Chapter in ${safeRender(area.name)} is missing a name.` });
          }
          if (!comp.questions_count || comp.questions_count <= 0) {
            validationErrors.push({ id: `comp-${areaIdx}-${compIdx}-count`, level: 'error', message: `Chapter ${safeRender(comp.name)} must have at least 1 question.` });
          }
          if (!comp.learning_domain) {
            validationErrors.push({ id: `comp-${areaIdx}-${compIdx}-domain`, level: 'error', message: `Chapter ${safeRender(comp.name)} is missing a learning domain.` });
          }
        });
      });

      setErrors(validationErrors);
      setIsValid(validationErrors.filter(e => e.level === 'error').length === 0);
    } catch (err) {
      toast.error("Failed to run validation.");
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async () => {
    if (!isValid) {
      toast.error("Cannot activate blueprint. Please fix all critical errors first.");
      return;
    }
    try {
      setIsSubmitting(true);
      await blueprintApi.update(blueprintId, { is_active: true });
      toast.success("Blueprint activated successfully!");
      router.push(`/admin/blueprints/${blueprintId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to activate blueprint");
    } finally {
      setIsSubmitting(false);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  return (
    <div className="space-y-8 max-w-4xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-emerald-500" />
              Blueprint Validation
            </h1>
            <p className="text-sm text-slate-500 mt-1">Ensure your blueprint is complete and valid before publishing.</p>
          </div>
        </div>
        <Button 
          onClick={handleActivate} 
          disabled={!isValid || isSubmitting} 
          className={isValid ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-slate-200 text-slate-400 cursor-not-allowed"}
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
          Activate Blueprint
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className={`border-none shadow-md rounded-3xl overflow-hidden ${isValid ? "bg-emerald-50/50 border-emerald-200" : "bg-rose-50/50 border-rose-200"}`}>
          <CardContent className="p-6 flex flex-col items-center text-center space-y-3">
            {isValid ? <CheckCircle2 className="h-12 w-12 text-emerald-500" /> : <XCircle className="h-12 w-12 text-rose-500" />}
            <div>
              <h3 className="font-bold text-lg">{isValid ? "Blueprint Valid" : "Validation Failed"}</h3>
              <p className="text-xs text-slate-500">
                {isValid ? "Ready for activation and student preview." : "Fix critical errors to enable activation."}
              </p>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-none shadow-md rounded-3xl">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-3">
            <AlertTriangle className="h-12 w-12 text-amber-500" />
            <div>
              <h3 className="font-bold text-lg">{errors.filter(e => e.level === 'error').length} Errors</h3>
              <p className="text-xs text-slate-500">Critical issues that must be fixed.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-md rounded-3xl">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-3">
            <Info className="h-12 w-12 text-blue-500" />
            <div>
              <h3 className="font-bold text-lg">{errors.filter(e => e.level === 'warning').length} Warnings</h3>
              <p className="text-xs text-slate-500">Minor issues that don't block activation.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg">Validation Checklist</CardTitle>
          <CardDescription>Detailed list of all issues found in the blueprint structure.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {errors.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <p className="text-slate-600 font-medium">Everything looks perfect!</p>
              <p className="text-sm text-slate-400">Your blueprint is complete and ready for publication.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {errors.map((err, idx) => (
                <div key={idx} className="p-4 flex items-start gap-4 hover:bg-slate-50 transition-colors">
                  <div className={`p-1 rounded-full ${err.level === 'error' ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600"}`}>
                    {err.level === 'error' ? <XCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">{err.message}</p>
                    {err.item && <p className="text-xs text-slate-500 mt-1">Item ID: {err.item.id}</p>}
                  </div>
                  <Badge variant="outline" className={err.level === 'error' ? "text-rose-600 border-rose-200" : "text-amber-600 border-amber-200"}>
                    {err.level === 'error' ? "Critical" : "Warning"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


