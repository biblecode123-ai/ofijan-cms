"use client";

import React, { useState, useEffect } from "react";
import { examApi } from "@/lib/api";
import { format } from "date-fns";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { Download, File as FileIcon, Loader2, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

// Since jspdf-autotable extends jsPDF, we augment the type
declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface ExamResult {
  id: number;
  student_name: string;
  student_email: string | null;
  score: number;
  correct_answers: number;
  wrong_answers: number;
  skipped_answers: number;
  total_questions: number;
  time_taken: number;
  status: string;
  submitted_at: string;
}

interface ExamInfo {
  id: number;
  exam_title: string;
  total_questions: number;

}

export function ExamResults({ examId }: { examId: number }) {
  const router = useRouter();
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exam, setExam] = useState<ExamInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const data = await examApi.getResults(examId);
        if (data && data.results) {
          setResults(data.results);
          setExam(data.exam);
        } else {
            console.error(data);
            setError("Failed to load results. Unexpected response format.");
        }
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to load results");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [examId]);

  const exportToExcel = async () => {
    if (!results.length) return;
    // xlsx is a heavy lib — load it lazily only when the user exports.
    const XLSX = await import("xlsx");
    const worksheetData = results.map(r => ({
      "Student Name": r.student_name,
      "Email": r.student_email || "N/A",
      "Score (%)": r.score,
      "Correct": r.correct_answers,
      "Wrong": r.wrong_answers,
      "Skipped": r.skipped_answers,
      "Time Taken (s)": r.time_taken,
      "Status": r.status,
      "Submitted At": r.submitted_at ? format(new Date(r.submitted_at), "PPp") : "Not Submitted",
    }));

    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");
    XLSX.writeFile(workbook, `Exam_${exam?.exam_title}_Results.xlsx`);
  };

  const exportToPDF = () => {
    if (!results.length) return;
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`Exam Results: ${exam?.exam_title}`, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Total Questions: ${exam?.total_questions}`, 14, 30);
    
    const tableColumn = ["Student", "Email", "Score (%)", "Correct", "Wrong", "Status"];
    const tableRows = results.map(r => [
      r.student_name,
      r.student_email || "N/A",
      `${r.score}%`,
      r.correct_answers.toString(),
      r.wrong_answers.toString(),
      r.status
    ]);

    doc.autoTable({
      head: [tableColumn],
      body: tableRows,
      startY: 40,
    });
    
    doc.save(`Exam_${exam?.exam_title}_Results.pdf`);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <h3 className="text-xl font-bold text-red-500 mb-2">Error Loading Results</h3>
        <p className="text-muted-foreground">{error}</p>
        <button 
          onClick={() => router.back()}
          className="mt-4 px-4 py-2 bg-secondary text-secondary-foreground rounded-md shadow-sm"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <button 
            onClick={() => router.back()}
            className="flex items-center text-sm text-muted-foreground hover:text-primary mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Exams
          </button>
          <h2 className="text-3xl font-bold tracking-tight">Results: {exam?.exam_title}</h2>
          <p className="text-muted-foreground">
            Total participants: {results.length} &bull; Questions: {exam?.total_questions}
          </p>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={exportToPDF}
            disabled={results.length === 0}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
          >
            <FileIcon className="mr-2 h-4 w-4 text-red-500" />
            Export PDF
          </button>
          <button
            onClick={exportToExcel}
            disabled={results.length === 0}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-green-600 text-primary-foreground hover:bg-green-600/90 h-10 px-4 py-2"
          >
            <Download className="mr-2 h-4 w-4" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <div className="relative w-full overflow-auto">
          <table className="w-full caption-bottom text-sm">
            <thead className="[&_tr]:border-b bg-muted/50">
              <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Student</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Score</th>
                <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">C/W/S</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Status</th>
                <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Submitted At</th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 align-middle text-center text-muted-foreground py-10">
                    No attempts recorded for this exam yet.
                  </td>
                </tr>
              ) : (
                results.map((result) => (
                  <tr key={result.id} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                    <td className="p-4 align-middle">
                      <div className="font-medium">{result.student_name}</div>
                      <div className="text-xs text-muted-foreground">{result.student_email || "Guest User"}</div>
                    </td>
                    <td className="p-4 align-middle font-medium">
                      <span className={result.score >= 50 ? "text-green-600" : "text-red-500"}>
                        {result.score}%
                      </span>
                    </td>
                    <td className="p-4 align-middle text-center whitespace-nowrap">
                      <span className="text-green-600">{result.correct_answers}</span> / 
                      <span className="text-red-500"> {result.wrong_answers}</span> / 
                      <span className="text-gray-500"> {result.skipped_answers}</span>
                    </td>
                    <td className="p-4 align-middle capitalize">{result.status}</td>
                    <td className="p-4 align-middle text-right text-muted-foreground">
                      {result.submitted_at ? format(new Date(result.submitted_at), "PPp") : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
