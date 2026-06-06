"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ClipboardList } from "lucide-react";

export default function StudyTaskDetailsPage({ params }: { params: { id: string } }) {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-[#594fb6]" />
          Study Task Details #{params.id}
        </h2>
      </div>
      <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
        <p className="text-slate-600">
          This is a placeholder for the study task details page. Here you would typically see the detailed information regarding the selected task such as the full course structure, student progress, materials used, etc.
        </p>
      </div>
    </div>
  );
}
