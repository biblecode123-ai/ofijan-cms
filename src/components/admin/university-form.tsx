"use client";

import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { University } from "@/lib/api";

// Zod validation schema
const universitySchema = z.object({
  name_am: z.string().min(1, "Amharic name is required"),
  name_en: z.string().min(1, "English name is required"),
  institution_type: z.enum(["Public", "Private"], {
    required_error: "Institution type is required",
  }),
  generation: z.number().optional().nullable(),
  distance_from_aa_km: z
    .number()
    .min(0, "Distance must be positive")
    .or(z.string().regex(/^\d+$/).transform(Number))
    .optional(),
  weather_description: z.string().min(1, "Weather description is required"),
  cafe_quality_info: z.string().min(1, "Cafe quality info is required"),
  restroom_condition: z.string().optional(),
  utilities_status: z.string().min(1, "Utilities status is required"),
  cost_of_living_index: z.enum(["Low", "Medium", "High"], {
    required_error: "Cost of living index is required",
  }),
  official_website: z
    .string()
    .url("Invalid URL format")
    .or(z.literal(""))
    .optional()
    .nullable(),
  general_notes: z.string().optional().nullable(),
});

export type UniversityFormData = z.infer<typeof universitySchema>;

interface UniversityFormProps {
  onSubmit: (data: UniversityFormData) => Promise<void>;
  initialData?: Partial<University>;
  isSubmitting?: boolean;
  submitLabel?: string;
}

export function UniversityForm({
  onSubmit,
  initialData,
  isSubmitting = false,
  submitLabel = "Save University",
}: UniversityFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<UniversityFormData>({
    resolver: zodResolver(universitySchema),
    defaultValues: {
      name_am: initialData?.name_am || "",
      name_en: initialData?.name_en || "",
      institution_type: (initialData?.institution_type as "Public" | "Private") || "Public",
      generation: initialData?.generation || null,
      distance_from_aa_km: initialData?.distance_from_aa_km || 0,
      weather_description: initialData?.weather_description || "",
      cafe_quality_info: initialData?.cafe_quality_info || "",
      restroom_condition: initialData?.restroom_condition || "",
      utilities_status: initialData?.utilities_status || "",
      cost_of_living_index: (initialData?.cost_of_living_index as "Low" | "Medium" | "High") || "Medium",
      official_website: initialData?.official_website || "",
      general_notes: initialData?.general_notes || "",
    },
  });

  const institutionType = watch("institution_type");
  const costOfLivingIndex = watch("cost_of_living_index");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Multi-language Names */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">University Names</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="english" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="english">English</TabsTrigger>
              <TabsTrigger value="amharic">አማርኛ (Amharic)</TabsTrigger>
            </TabsList>
            <TabsContent value="english" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name_en">
                  English Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name_en"
                  placeholder="e.g. Addis Ababa University"
                  {...register("name_en")}
                />
                {errors.name_en && (
                  <p className="text-sm text-destructive">{errors.name_en.message}</p>
                )}
              </div>
            </TabsContent>
            <TabsContent value="amharic" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name_am">
                  አማርኛ ስም (Amharic Name){" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name_am"
                  placeholder="e.g. አዲስ አበባ ዩኒቨርሲቲ"
                  {...register("name_am")}
                />
                {errors.name_am && (
                  <p className="text-sm text-destructive">{errors.name_am.message}</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Institution Type */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Institution Type</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="institution_type">
              Institution Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={institutionType}
              onValueChange={(value) =>
                setValue("institution_type", value as "Public" | "Private")
              }
            >
              <SelectTrigger id="institution_type">
                <SelectValue placeholder="Select institution type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Public">Public</SelectItem>
                <SelectItem value="Private">Private</SelectItem>
              </SelectContent>
            </Select>
            {errors.institution_type && (
              <p className="text-sm text-destructive">
                {errors.institution_type.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="generation">Generation (Optional)</Label>
            <Input
              id="generation"
              type="number"
              placeholder="e.g. 1"
              {...register("generation", { valueAsNumber: true })}
            />
            {errors.generation && (
              <p className="text-sm text-destructive">{errors.generation.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Location & Contact */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Location & Contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="distance_from_aa_km">
              Distance from Addis Ababa (km){" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="distance_from_aa_km"
              type="number"
              placeholder="e.g. 500"
              {...register("distance_from_aa_km", { valueAsNumber: true })}
            />
            {errors.distance_from_aa_km && (
              <p className="text-sm text-destructive">
                {errors.distance_from_aa_km.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="official_website">Official Website (Optional)</Label>
            <Input
              id="official_website"
              type="url"
              placeholder="https://example.com"
              {...register("official_website")}
            />
            {errors.official_website && (
              <p className="text-sm text-destructive">
                {errors.official_website.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Campus Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Campus Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="weather_description">
              Weather Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="weather_description"
              placeholder="Describe the typical weather conditions..."
              className="resize-none min-h-[100px]"
              {...register("weather_description")}
            />
            {errors.weather_description && (
              <p className="text-sm text-destructive">
                {errors.weather_description.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cafe_quality_info">
              Cafe Quality Info <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="cafe_quality_info"
              placeholder="Describe the quality of campus cafes and food options..."
              className="resize-none min-h-[100px]"
              {...register("cafe_quality_info")}
            />
            {errors.cafe_quality_info && (
              <p className="text-sm text-destructive">
                {errors.cafe_quality_info.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="restroom_condition">
              Restroom Condition (Optional)
            </Label>
            <Textarea
              id="restroom_condition"
              placeholder="Describe the condition of restroom facilities..."
              className="resize-none min-h-[80px]"
              {...register("restroom_condition")}
            />
            {errors.restroom_condition && (
              <p className="text-sm text-destructive">
                {errors.restroom_condition.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="utilities_status">
              Utilities Status <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="utilities_status"
              placeholder="Describe electricity, water, internet availability..."
              className="resize-none min-h-[100px]"
              {...register("utilities_status")}
            />
            {errors.utilities_status && (
              <p className="text-sm text-destructive">
                {errors.utilities_status.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Cost of Living */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cost of Living</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cost_of_living_index">
              Cost of Living Index <span className="text-destructive">*</span>
            </Label>
            <Select
              value={costOfLivingIndex}
              onValueChange={(value) =>
                setValue("cost_of_living_index", value as "Low" | "Medium" | "High")
              }
            >
              <SelectTrigger id="cost_of_living_index">
                <SelectValue placeholder="Select cost of living index" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Low">Low</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="High">High</SelectItem>
              </SelectContent>
            </Select>
            {errors.cost_of_living_index && (
              <p className="text-sm text-destructive">
                {errors.cost_of_living_index.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Additional Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Additional Notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="general_notes">General Notes (Optional)</Label>
            <Textarea
              id="general_notes"
              placeholder="Any additional information about the university..."
              className="resize-none min-h-[100px]"
              {...register("general_notes")}
            />
            {errors.general_notes && (
              <p className="text-sm text-destructive">
                {errors.general_notes.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
