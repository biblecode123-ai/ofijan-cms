"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft, Plus, Trash2 } from "lucide-react";
import { teacherApi } from "@/lib/api";

export default function TeacherCreateExamPage() {
    const [creating, setCreating] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [topics, setTopics] = useState<any[]>([]);
    const [exam, setExam] = useState({
        exam_title: "",
        category_id: "",
        total_time: "60",
        password: "",
        is_active: true,
    });
    const [questions, setQuestions] = useState<any[]>([
        {
            question_text: "",
            question_type: "multiple_choice",
            topic_id: "",
            points: 1,
            options: [
                { option_text: "", is_correct: false },
                { option_text: "", is_correct: false },
                { option_text: "", is_correct: false },
                { option_text: "", is_correct: false },
            ],
        },
    ]);

    useEffect(() => {
        async function fetchData() {
            try {
                const [catRes, topicRes] = await Promise.allSettled([
                    teacherApi.getCategories(),
                    teacherApi.getTopics(),
                ]);
                if (catRes.status === "fulfilled") {
                    setCategories(catRes.value.categories ?? catRes.value ?? []);
                }
                if (topicRes.status === "fulfilled") {
                    setTopics(topicRes.value.topics ?? topicRes.value ?? []);
                }
            } catch (err) {
                console.error("Failed to fetch reference data:", err);
            }
        }
        fetchData();
    }, []);

    function addQuestion() {
        setQuestions([
            ...questions,
            {
                question_text: "",
                question_type: "multiple_choice",
                topic_id: "",
                points: 1,
                options: [
                    { option_text: "", is_correct: false },
                    { option_text: "", is_correct: false },
                    { option_text: "", is_correct: false },
                    { option_text: "", is_correct: false },
                ],
            },
        ]);
    }

    function removeQuestion(index: number) {
        if (questions.length <= 1) return;
        setQuestions(questions.filter((_, i) => i !== index));
    }

    function updateQuestion(index: number, field: string, value: any) {
        const updated = [...questions];
        updated[index] = { ...updated[index], [field]: value };
        setQuestions(updated);
    }

    function updateOption(qIndex: number, oIndex: number, field: string, value: any) {
        const updated = [...questions];
        if (field === "is_correct") {
            updated[qIndex].options = updated[qIndex].options.map((o: any, i: number) => ({
                ...o,
                is_correct: i === oIndex,
            }));
        } else {
            updated[qIndex].options[oIndex] = { ...updated[qIndex].options[oIndex], [field]: value };
        }
        setQuestions(updated);
    }

    async function handleCreate() {
        if (!exam.exam_title || !exam.category_id || !exam.total_time) return;
        try {
            setCreating(true);
            const payload = {
                exam_title: exam.exam_title,
                category_id: parseInt(exam.category_id),
                total_time: parseInt(exam.total_time),
                password: exam.password || undefined,
                is_active: exam.is_active,
                questions: questions.map((q) => ({
                    question_text: q.question_text,
                    question_type: q.question_type,
                    topic_id: q.topic_id ? parseInt(q.topic_id) : null,
                    points: parseInt(q.points) || 1,
                    options: q.question_type !== "blank" ? q.options.filter((o: any) => o.option_text) : undefined,
                    answer: q.question_type === "blank" ? q.answer : undefined,
                })),
            };
            const res = await teacherApi.createExam(payload);
            window.location.href = `/teacher/exams`;
        } catch (err) {
            console.error("Failed to create exam:", err);
        } finally {
            setCreating(false);
        }
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => (window.location.href = "/teacher/exams")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Create Exam</h1>
                    <p className="text-slate-500 mt-1">Create a new exam with questions</p>
                </div>
            </div>

            {/* Exam Details */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg font-bold text-slate-900">Exam Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                            placeholder="Exam Title *"
                            value={exam.exam_title}
                            onChange={(e) => setExam({ ...exam, exam_title: e.target.value })}
                            className="rounded-xl"
                        />
                        <select
                            className="w-full p-2 border rounded-xl"
                            value={exam.category_id}
                            onChange={(e) => setExam({ ...exam, category_id: e.target.value })}
                        >
                            <option value="">Select Category *</option>
                            {categories.map((c: any) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                        <Input
                            placeholder="Total Time (minutes) *"
                            type="number"
                            value={exam.total_time}
                            onChange={(e) => setExam({ ...exam, total_time: e.target.value })}
                            className="rounded-xl"
                        />
                        <Input
                            placeholder="Password (optional)"
                            value={exam.password}
                            onChange={(e) => setExam({ ...exam, password: e.target.value })}
                            className="rounded-xl"
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Questions */}
            {questions.map((q, qIdx) => (
                <Card key={qIdx} className="border-0 shadow-sm rounded-2xl">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg font-bold text-slate-900">Question {qIdx + 1}</CardTitle>
                            {questions.length > 1 && (
                                <Button variant="ghost" size="icon" className="text-red-500" onClick={() => removeQuestion(qIdx)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <textarea
                            className="w-full p-3 border rounded-xl"
                            placeholder="Question text *"
                            value={q.question_text}
                            onChange={(e) => updateQuestion(qIdx, "question_text", e.target.value)}
                        />
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <select
                                className="p-2 border rounded-xl"
                                value={q.question_type}
                                onChange={(e) => updateQuestion(qIdx, "question_type", e.target.value)}
                            >
                                <option value="multiple_choice">Multiple Choice</option>
                                <option value="true_false">True/False</option>
                                <option value="blank">Fill in the Blank</option>
                            </select>
                            <select
                                className="p-2 border rounded-xl"
                                value={q.topic_id}
                                onChange={(e) => updateQuestion(qIdx, "topic_id", e.target.value)}
                            >
                                <option value="">Select Topic</option>
                                {topics.map((t: any) => (
                                    <option key={t.id} value={t.id}>{t.topic_name}</option>
                                ))}
                            </select>
                            <Input
                                placeholder="Points"
                                type="number"
                                value={q.points}
                                onChange={(e) => updateQuestion(qIdx, "points", e.target.value)}
                                className="rounded-xl"
                            />
                        </div>

                        {/* Options */}
                        {q.question_type !== "blank" && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium text-slate-600">Options (click radio to mark correct)</p>
                                {q.options.map((opt: any, oIdx: number) => (
                                    <div key={oIdx} className="flex items-center gap-2">
                                        <input
                                            type="radio"
                                            name={`correct-${qIdx}`}
                                            checked={opt.is_correct}
                                            onChange={() => updateOption(qIdx, oIdx, "is_correct", true)}
                                        />
                                        <Input
                                            placeholder={`Option ${oIdx + 1}`}
                                            value={opt.option_text}
                                            onChange={(e) => updateOption(qIdx, oIdx, "option_text", e.target.value)}
                                            className="rounded-xl flex-1"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}

                        {q.question_type === "blank" && (
                            <Input
                                placeholder="Correct Answer *"
                                value={q.answer ?? ""}
                                onChange={(e) => updateQuestion(qIdx, "answer", e.target.value)}
                                className="rounded-xl"
                            />
                        )}
                    </CardContent>
                </Card>
            ))}

            <Button variant="outline" className="rounded-xl gap-2" onClick={addQuestion}>
                <Plus className="h-4 w-4" />
                Add Question
            </Button>

            <div className="flex gap-2">
                <Button
                    className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                    onClick={handleCreate}
                    disabled={creating || !exam.exam_title || !exam.category_id}
                >
                    {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Create Exam
                </Button>
                <Button variant="outline" className="rounded-xl" onClick={() => (window.location.href = "/teacher/exams")}>
                    Cancel
                </Button>
            </div>
        </div>
    );
}
