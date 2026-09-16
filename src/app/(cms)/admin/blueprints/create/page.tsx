"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { blueprintApi, departmentApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { ArrowLeft, BrainCircuit, Loader2 } from "lucide-react";

interface Department {
  id: number;
  name: string;
}

export default function CreateBlueprintPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    department_id: "",
    name: "",
    academic_year_ec: "",
    compiled_by: "",
    published_date: "",
  });

  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async () => {
    try {
      setPageLoading(true);
      const res = await departmentApi.getAllSimple();
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      setDepartments(extractArray(res));
    } catch (err: any) {
      toast.error(err?.message || "Failed to load departments");
    } finally {
      setPageLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.department_id) newErrors.department_id = "Department is required";
    if (!formData.academic_year_ec.trim()) newErrors.academic_year_ec = "Academic year is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please fix the errors in the form.");
      return;
    }

    try {
      setLoading(true);
      await blueprintApi.create({
        department_id: parseInt(formData.department_id),
        name: formData.name || undefined,
        academic_year_ec: formData.academic_year_ec,
        compiled_by: formData.compiled_by || undefined,
        published_date: formData.published_date || undefined,
      });
      toast.success("Blueprint created successfully!");
      router.push("/admin/blueprints");
    } catch (err: any) {
      if (err.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests.");
      } else if (err.status === 403) {
        toast.error("Create failed: You don't have permission to create blueprints.");
      } else {
        toast.error(err.message || "Failed to create blueprint");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/admin/blueprints")}
          className="rounded-2xl hover:bg-slate-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-purple-500" />
            Create Blueprint
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Add a new exam blueprint framework for a department.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Blueprint Details</CardTitle>
            <CardDescription>
              Fill in the information below to create a new blueprint.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-2">
              <Label htmlFor="department">
                Department <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.department_id}
                onValueChange={(value) => handleInputChange("department_id", value)}
              >
                <SelectTrigger id="department" className={errors.department_id ? "border-destructive" : ""}>
                  <SelectValue placeholder="Select a department..." />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id.toString()}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.department_id && (
                <p className="text-sm text-destructive">{errors.department_id}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="name">Blueprint Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                placeholder="e.g. Computer Science Comprehensive Exam"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="academic_year_ec">
                Academic Year (Ethiopian Calendar) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="academic_year_ec"
                value={formData.academic_year_ec}
                onChange={(e) => handleInputChange("academic_year_ec", e.target.value)}
                placeholder="e.g. 2016 E.C."
                className={errors.academic_year_ec ? "border-destructive" : ""}
              />
              {errors.academic_year_ec && (
                <p className="text-sm text-destructive">{errors.academic_year_ec}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="compiled_by">Compiled By</Label>
              <Input
                id="compiled_by"
                value={formData.compiled_by}
                onChange={(e) => handleInputChange("compiled_by", e.target.value)}
                placeholder="e.g. Ministry of Education"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="published_date">Published Date</Label>
              <Input
                id="published_date"
                type="date"
                value={formData.published_date}
                onChange={(e) => handleInputChange("published_date", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3 mt-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/admin/blueprints")}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              "Create Blueprint"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
