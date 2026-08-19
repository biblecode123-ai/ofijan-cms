"use client";

import React, { useState, useRef, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { questionApi, questionOptionApi, examQuestionApi, examApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  Upload,
  Download,
  FileSpreadsheet,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileQuestion,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ParsedQuestion {
  question_text: string;
  question_type: string;
  topic: string;
  explanation: string;
  points: number;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
  correct_answer: string; // "A", "B", "C", "D", "E" or the actual answer text
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
}

async function generateTemplate() {
  // xlsx is a heavy lib — load it lazily only when the user downloads the template.
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  const headers = [
    "Question",
    "Type",
    "Topic",
    "Option A",
    "Option B",
    "Option C",
    "Option D",
    "Option E",
    "Correct Answer",
    "Explanation",
    "Points",
  ];

  const sampleRows = [
    [
      "What is the capital of France?",
      "multiple_choice",
      "Geography",
      "London",
      "Paris",
      "Berlin",
      "Madrid",
      "",
      "B",
      "Paris is the capital city of France.",
      1,
    ],
    [
      "The Earth revolves around the Sun.",
      "true_false",
      "Science",
      "True",
      "False",
      "",
      "",
      "",
      "A",
      "The Earth orbits the Sun, not the other way around.",
      1,
    ],
    [
      "Explain the process of photosynthesis.",
      "essay",
      "Biology",
      "",
      "",
      "",
      "",
      "",
      "Plants use sunlight to convert CO2 and water into glucose and oxygen.",
      "Photosynthesis is how plants produce food using sunlight.",
      2,
    ],
    [
      "The powerhouse of the cell is the ___.",
      "blank",
      "Biology",
      "",
      "",
      "",
      "",
      "",
      "mitochondria",
      "The mitochondria generates ATP energy for the cell.",
      1,
    ],
    [
      "Match: Heart → ? / Lungs → ? / Brain → ?",
      "matching",
      "Anatomy",
      "",
      "",
      "",
      "",
      "",
      "Heart→Pumps blood / Lungs→Gas exchange / Brain→Controls body",
      "These are the primary functions of each organ.",
      2,
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);

  // Set column widths
  ws["!cols"] = [
    { wch: 45 }, // Question
    { wch: 18 }, // Type
    { wch: 15 }, // Topic
    { wch: 20 }, // Option A
    { wch: 20 }, // Option B
    { wch: 20 }, // Option C
    { wch: 20 }, // Option D
    { wch: 20 }, // Option E
    { wch: 15 }, // Correct Answer
    { wch: 40 }, // Explanation
    { wch: 8 }, // Points
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Questions");

  // Add an instructions sheet
  const instructions = [
    ["Excel Upload Instructions"],
    [""],
    ["Column", "Description", "Required"],
    ["Question", "The question text", "Yes"],
    ["Type", "multiple_choice, true_false, essay, matching, blank", "No (defaults to multiple_choice)"],
    ["Topic", "Topic name (will be auto-created if not found)", "No"],
    ["Option A-E", "Option text. Leave blank if not needed.", "Yes for MCQ/True-False"],
    ["Correct Answer", 'Letter (A/B/C/D/E) or text for essay/blank', "Yes"],
    ["Explanation", "Explanation for the answer", "No"],
    ["Points", "Points for this question (default: 1)", "No"],
    [""],
    ["Tips:"],
    ["- For True/False questions: put 'True' in Option A and 'False' in Option B, then set Correct Answer to A or B"],
    ["- For Essay questions: put the expected answer in the Correct Answer column, leave options blank"],
    ["- You can upload up to 500 questions at once"],
  ];

  const wsInstructions = XLSX.utils.aoa_to_sheet(instructions);
  wsInstructions["!cols"] = [{ wch: 20 }, { wch: 55 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsInstructions, "Instructions");

  XLSX.writeFile(wb, "question_upload_template.xlsx");
}

async function parseExcelFile(file: File): Promise<ParsedQuestion[]> {
  // xlsx is a heavy lib — load it lazily only when the user uploads a file to parse.
  // The local XLSX is captured by the FileReader onload closure below (resolved before
  // the promise executor runs), so the import must stay above the `new Promise`.
  const XLSX = await import("xlsx");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<any>(sheet, { defval: "" });

        if (rows.length === 0) {
          reject(new Error("Excel file is empty. Please add questions and try again."));
          return;
        }

        const questions: ParsedQuestion[] = rows.map((row: any) => {
          // Try to map columns flexibly
          const q: ParsedQuestion = {
            question_text: row["Question"] || row["question"] || row["question_text"] || "",
            question_type: (row["Type"] || row["type"] || row["question_type"] || "multiple_choice").toLowerCase().trim(),
            topic: row["Topic"] || row["topic"] || "",
            option_a: String(row["Option A"] || row["option_a"] || row["A"] || "").trim(),
            option_b: String(row["Option B"] || row["option_b"] || row["B"] || "").trim(),
            option_c: String(row["Option C"] || row["option_c"] || row["C"] || "").trim(),
            option_d: String(row["Option D"] || row["option_d"] || row["D"] || "").trim(),
            option_e: String(row["Option E"] || row["option_e"] || row["E"] || "").trim(),
            correct_answer: String(row["Correct Answer"] || row["correct_answer"] || row["Answer"] || row["answer"] || "").trim(),
            explanation: row["Explanation"] || row["explanation"] || "",
            points: parseInt(row["Points"] || row["points"] || "1") || 1,
            status: "pending",
          };
          return q;
        }).filter(q => q.question_text.trim() !== "");

        resolve(questions);
      } catch (err) {
        reject(new Error("Failed to parse Excel file. Please check the format."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsArrayBuffer(file);
  });
}

export default function ExcelUploadPage() {
  const params = useParams();
  const router = useRouter();
  const examId = Number(params.id);
  const { user, initializeAuth } = useAuthStore();

  // Hydrate auth store from localStorage on mount
  useEffect(() => {
    initializeAuth();
  }, []);

  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [fileName, setFileName] = useState<string>("");
  const [examData, setExamData] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch exam to inherit course_id for imported questions
  useEffect(() => {
    if (examId) {
      examApi.getById(examId).then((e) => setExamData(e)).catch(() => {});
    }
  }, [examId]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const parsed = await parseExcelFile(file);
      setQuestions(parsed);
      toast.success(`Parsed ${parsed.length} questions from ${file.name}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to parse file");
      setQuestions([]);
    }

    // Reset input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async () => {
    if (questions.length === 0) return;

    setUploading(true);
    setProgress({ done: 0, total: questions.length });

    const updatedQuestions = [...questions];
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < updatedQuestions.length; i++) {
      const q = updatedQuestions[i];
      updatedQuestions[i] = { ...q, status: "uploading" };
      setQuestions([...updatedQuestions]);

      try {
        const type = q.question_type.toLowerCase().trim();

        // Build the question payload (no created_by — backend auto-sets from auth user)
        const questionPayload: any = {
          question_text: q.question_text,
          question_type: type,
          explanation: q.explanation || undefined,
          points: q.points || 1,
          approved: true,
          // Inherit curriculum from exam
          course_id: examData?.course_id || undefined,
        };

        // Include topic name (auto-created on backend)
        if (q.topic?.trim()) {
          questionPayload.topic = q.topic.trim();
        }

        // For essay, blank, matching: include the answer as a text field
        if (type === "essay" || type === "blank" || type === "matching") {
          questionPayload.answer = q.correct_answer;
        }

        const createdQuestion = await questionApi.create(questionPayload);

        // For MCQ and true_false: create options
        if (type === "multiple_choice" || type === "true_false" || type === "mcq") {
          const optionsRaw = [
            { text: q.option_a, letter: "A" },
            { text: q.option_b, letter: "B" },
            { text: q.option_c, letter: "C" },
            { text: q.option_d, letter: "D" },
            { text: q.option_e, letter: "E" },
          ].filter((o) => o.text.trim() !== "");

          if (optionsRaw.length > 0) {
            const correctLetter = q.correct_answer.trim().toUpperCase();
            const optionsPayload = optionsRaw.map((o) => ({
              option_text: o.text,
              is_correct: o.letter === correctLetter,
            }));

            await questionOptionApi.bulkCreate(createdQuestion.id, optionsPayload as any[]);
          }
        }

        // Link question to exam
        await examQuestionApi.batchAddQuestions(examId, [createdQuestion.id]);

        updatedQuestions[i] = { ...q, status: "success" };
        successCount++;
      } catch (err: any) {
        const errMsg = err?.data?.errors
          ? Object.values(err.data.errors).flat().join(", ")
          : err?.message || "Upload failed";
        updatedQuestions[i] = { ...q, status: "error", error: errMsg };
        errorCount++;
      }

      setProgress({ done: i + 1, total: updatedQuestions.length });
      setQuestions([...updatedQuestions]);
    }

    setUploading(false);

    if (errorCount === 0) {
      toast.success(`All ${successCount} questions uploaded successfully!`);
    } else {
      toast.warning(`${successCount} uploaded, ${errorCount} failed. Check errors below.`);
    }
  };

  const successCount = questions.filter((q) => q.status === "success").length;
  const errorCount = questions.filter((q) => q.status === "error").length;
  const pendingCount = questions.filter((q) => q.status === "pending").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Upload Questions from Excel
          </h1>
          <p className="text-slate-500">
            Bulk import questions into this exam using an Excel file
          </p>
        </div>
      </div>

      {/* Template Download + File Upload */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Download Template */}
        <Card className="border-dashed border-2 border-blue-200 bg-blue-50/30">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <FileSpreadsheet className="h-10 w-10 text-blue-500 mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Step 1: Download Template
            </h3>
            <p className="text-xs text-slate-500 mb-4 max-w-[280px]">
              Download the Excel template, fill in your questions, then upload it.
            </p>
            <Button variant="outline" onClick={generateTemplate} className="border-blue-300 text-blue-700 hover:bg-blue-100">
              <Download className="mr-2 h-4 w-4" />
              Download Template
            </Button>
          </CardContent>
        </Card>

        {/* Upload File */}
        <Card className="border-dashed border-2 border-emerald-200 bg-emerald-50/30">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <Upload className="h-10 w-10 text-emerald-500 mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Step 2: Upload Excel File
            </h3>
            <p className="text-xs text-slate-500 mb-4 max-w-[280px]">
              Upload your filled Excel file (.xlsx, .xls, .csv)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileSelect}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="border-emerald-300 text-emerald-700 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              {fileName || "Choose File"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Parsed Questions Preview */}
      {questions.length > 0 && (
        <>
          {/* Summary Bar */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-4">
              <Badge variant="secondary" className="text-sm">
                {questions.length} questions parsed
              </Badge>
              {successCount > 0 && (
                <Badge className="bg-green-100 text-green-700 text-sm">
                  {successCount} uploaded
                </Badge>
              )}
              {errorCount > 0 && (
                <Badge className="bg-red-100 text-red-700 text-sm">
                  {errorCount} errors
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setQuestions([]);
                  setFileName("");
                }}
                disabled={uploading}
              >
                Clear
              </Button>
              <Button
                onClick={handleUpload}
                disabled={uploading || pendingCount === 0}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading {progress.done}/{progress.total}
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload {pendingCount} Questions
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Progress Bar */}
          {uploading && (
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
          )}

          {/* Question Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-10">
                      #
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Question
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-28">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-32">
                      Options
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-20">
                      Answer
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-20">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {questions.map((q, idx) => {
                    const options = [q.option_a, q.option_b, q.option_c, q.option_d, q.option_e].filter(Boolean);
                    return (
                      <tr
                        key={idx}
                        className={cn(
                          "transition-colors",
                          q.status === "success" && "bg-green-50/30",
                          q.status === "error" && "bg-red-50/30",
                          q.status === "uploading" && "bg-blue-50/20"
                        )}
                      >
                        <td className="px-4 py-3 text-slate-500 font-medium">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <p className="text-slate-900 font-medium truncate max-w-[300px]">
                            {q.question_text}
                          </p>
                          {q.topic && (
                            <span className="text-[11px] text-slate-400">{typeof q.topic === 'object' ? (q.topic as any)?.topic_name || (q.topic as any)?.name || 'Topic' : q.topic}</span>
                          )}
                          {q.error && (
                            <p className="text-[11px] text-red-500 mt-1">{q.error}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {q.question_type.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {options.length > 0
                            ? options.map((o, i) => (
                                <span key={i} className={cn(
                                  "block",
                                  String.fromCharCode(65 + i) === q.correct_answer.toUpperCase() && "text-green-600 font-medium"
                                )}>
                                  {String.fromCharCode(65 + i)}. {o.length > 25 ? o.slice(0, 25) + "..." : o}
                                  {String.fromCharCode(65 + i) === q.correct_answer.toUpperCase() && " ✓"}
                                </span>
                              ))
                            : <span className="text-slate-300">—</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-emerald-600">
                          {q.correct_answer}
                        </td>
                        <td className="px-4 py-3">
                          {q.status === "pending" && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                              <FileQuestion className="h-3 w-3" /> Pending
                            </span>
                          )}
                          {q.status === "uploading" && (
                            <span className="inline-flex items-center gap-1 text-xs text-blue-500">
                              <Loader2 className="h-3 w-3 animate-spin" /> Uploading
                            </span>
                          )}
                          {q.status === "success" && (
                            <span className="inline-flex items-center gap-1 text-xs text-green-600">
                              <CheckCircle2 className="h-3 w-3" /> Done
                            </span>
                          )}
                          {q.status === "error" && (
                            <span className="inline-flex items-center gap-1 text-xs text-red-500">
                              <XCircle className="h-3 w-3" /> Failed
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* After Upload: Go Back */}
          {!uploading && successCount === questions.length && questions.length > 0 && (
            <div className="flex justify-center">
              <Button
                size="lg"
                onClick={() => router.push(`/admin/exams/${examId}/questions`)}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                View All Questions
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
