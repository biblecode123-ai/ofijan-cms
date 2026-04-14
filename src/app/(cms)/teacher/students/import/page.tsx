"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Upload, ArrowLeft, CheckCircle, XCircle } from "lucide-react";
import { teacherApi } from "@/lib/api";

export default function TeacherImportStudentsPage() {
    const router = useRouter();
    const [importing, setImporting] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [jsonData, setJsonData] = useState("");
    const [mode, setMode] = useState<"csv" | "json">("csv");
    const [result, setResult] = useState<any>(null);

    async function handleCsvImport() {
        if (!file) return;
        try {
            setImporting(true);
            const res = await teacherApi.importStudentsCsv(file);
            setResult(res);
        } catch (err) {
            console.error("Import failed:", err);
            setResult({ message: "Import failed", imported_count: 0, skipped_count: 0 });
        } finally {
            setImporting(false);
        }
    }

    async function handleJsonImport() {
        if (!jsonData.trim()) return;
        try {
            setImporting(true);
            const students = JSON.parse(jsonData);
            const res = await teacherApi.importStudents({ students: Array.isArray(students) ? students : [students] });
            setResult(res);
        } catch (err) {
            console.error("Import failed:", err);
            setResult({ message: "Import failed. Check JSON format.", imported_count: 0, skipped_count: 0 });
        } finally {
            setImporting(false);
        }
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => router.push("/teacher/students")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Import Students</h1>
                    <p className="text-slate-500 mt-1">Bulk import students from CSV or JSON</p>
                </div>
            </div>

            {/* Mode Toggle */}
            <div className="flex gap-2">
                <Button
                    variant={mode === "csv" ? "default" : "outline"}
                    onClick={() => setMode("csv")}
                    className="rounded-xl"
                >
                    CSV File
                </Button>
                <Button
                    variant={mode === "json" ? "default" : "outline"}
                    onClick={() => setMode("json")}
                    className="rounded-xl"
                >
                    JSON Array
                </Button>
            </div>

            {/* CSV Import */}
            {mode === "csv" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">Upload CSV File</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-slate-500">
                            CSV format: <code className="bg-slate-100 px-1 rounded">name,email,password,phone_number</code>
                        </p>
                        <p className="text-xs text-slate-400">
                            First row is treated as header. Password defaults to "password123" if empty.
                        </p>
                        <Input
                            type="file"
                            accept=".csv,.txt"
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            className="rounded-xl"
                        />
                        <Button
                            className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl gap-2"
                            onClick={handleCsvImport}
                            disabled={!file || importing}
                        >
                            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            Import CSV
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* JSON Import */}
            {mode === "json" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">Paste JSON Array</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-slate-500">
                            JSON format: <code className="bg-slate-100 px-1 rounded">[{"{"}"name":"...", "email":"..."{"}"}]</code>
                        </p>
                        <textarea
                            className="w-full h-48 p-3 border rounded-xl font-mono text-sm"
                            placeholder={`[
  { "name": "John Doe", "email": "john@example.com" },
  { "name": "Jane Smith", "email": "jane@example.com", "password": "secure123" }
]`}
                            value={jsonData}
                            onChange={(e) => setJsonData(e.target.value)}
                        />
                        <Button
                            className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl gap-2"
                            onClick={handleJsonImport}
                            disabled={!jsonData.trim() || importing}
                        >
                            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            Import JSON
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Result */}
            {result && (
                <Card className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-slate-900">Import Result</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-center gap-2">
                                <CheckCircle className="h-5 w-5 text-green-500" />
                                <span className="text-sm">Imported: <strong>{result.imported_count ?? 0}</strong></span>
                            </div>
                            <div className="flex items-center gap-2">
                                <XCircle className="h-5 w-5 text-red-500" />
                                <span className="text-sm">Skipped: <strong>{result.skipped_count ?? 0}</strong></span>
                            </div>
                        </div>

                        {result.imported?.length > 0 && (
                            <div>
                                <p className="text-sm font-semibold text-green-700 mb-2">Imported Students:</p>
                                <div className="space-y-1">
                                    {result.imported.map((s: any, i: number) => (
                                        <p key={i} className="text-xs text-slate-600">
                                            {s.name} ({s.email})
                                        </p>
                                    ))}
                                </div>
                            </div>
                        )}

                        {result.skipped?.length > 0 && (
                            <div>
                                <p className="text-sm font-semibold text-red-700 mb-2">Skipped:</p>
                                <div className="space-y-1">
                                    {result.skipped.map((s: any, i: number) => (
                                        <p key={i} className="text-xs text-slate-600">
                                            {s.email ?? `Row ${s.row}`} - {s.reason}
                                        </p>
                                    ))}
                                </div>
                            </div>
                        )}

                        <Button
                            variant="outline"
                            className="rounded-xl"
                            onClick={() => router.push("/teacher/students")}
                        >
                            Back to Students
                        </Button>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
