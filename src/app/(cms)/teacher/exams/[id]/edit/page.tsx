"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { teacherApi } from "@/lib/api";
import { ExamEditor } from "@/components/admin/exam-editor";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function TeacherEditExamPage() {
    const params = useParams();
    const router = useRouter();
    const examId = Number(params.id);

    const [exam, setExam] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchExam() {
            try {
                setLoading(true);
                const data = await teacherApi.getExam(examId);
                setExam(data);
            } catch (err: any) {
                console.error("Failed to fetch exam for editing:", err);
                toast.error("Failed to load exam data");
                router.push("/teacher/exams");
            } finally {
                setLoading(false);
            }
        }
        fetchExam();
    }, [examId, router]);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="p-8">
            <ExamEditor 
                role="teacher"
                initialData={exam}
                isEditing={true}
            />
        </div>
    );
}
