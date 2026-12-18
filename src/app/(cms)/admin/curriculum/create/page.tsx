"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { curriculumApi, departmentApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { ArrowLeft, GraduationCap, Loader2 } from "lucide-react";

interface Department {
  id: number;
  name: string;
}

export default function CreateCurriculumPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    department_id: "",
    name: "",
    version: "",
    academic_year: "",
    description: "",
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
    if (!formData.name.trim()) newErrors.name = "Curriculum name is required";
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
      await curriculumApi.createCurriculum({
        department_id: parseInt(formData.department_id),
        name: formData.name,
        version: formData.version || undefined,
        academic_year: formData.academic_year || undefined,
        description: formData.description || undefined,
      });
      toast.success("Curriculum created successfully!");
      router.push("/admin/curriculum");
    } catch (err: any) {
      if (err.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests.");
      } else if (err.status === 403) {
        toast.error("Create failed: You don't have permission to create curricula.");
      } else {
        toast.error(err.message || "Failed to create curriculum");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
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
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div className="flex items-center gap-3 border-b border-[#E0E1DA] pb-5">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push("/admin/curriculum")}
          className="bg-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Curriculum</p>
          <h1 className="mt-1 font-display text-[26px] font-semibold leading-none tracking-[-0.025em] text-[#1B1A22]">
            Create curriculum
          </h1>
          <p className="mt-2 text-sm text-[#6E6D78]">
            Add a new academic curriculum for a department.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="cms-panel">
          <CardHeader className="border-b border-[#E0E1DA] pb-4">
            <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Curriculum details</CardTitle>
            <CardDescription>
              Fill in the fields below to create a curriculum.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pt-5">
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
              <Label htmlFor="name">
                Curriculum Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                placeholder="e.g. Bachelor of Science in Computer Science"
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="version">Version</Label>
                <Input
                  id="version"
                  value={formData.version}
                  onChange={(e) => handleInputChange("version", e.target.value)}
                  placeholder="e.g. 2024"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="academic-year">Academic Year</Label>
                <Input
                  id="academic-year"
                  value={formData.academic_year}
                  onChange={(e) => handleInputChange("academic_year", e.target.value)}
                  placeholder="e.g. 2024/2025"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange("description", e.target.value)}
                placeholder="Optional description of the curriculum..."
                className="resize-none h-24"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3 mt-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/admin/curriculum")}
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
              "Create curriculum"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
