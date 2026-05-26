"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { topicApi, questionApi, categoryApi, type Topic, type Question, type QuestionOption } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Loader2, 
  BookOpen, 
  FileText, 
  Tag,
  List,
  Grid,
  Clock,
  Target,
  Award,
  CheckCircle,
  AlertCircle,
  XCircle,
  Plus,
} from "lucide-react";

interface TopicQuestion {
  question_id: number;
  question_text: string;
  question_type: string;
  difficulty_level: string;
  points: number;
  exam_title?: string;
  exam_id?: number;
  exam_duration?: number;
  exam_category?: string;
  status?: string;
  explanation?: string;
  options?: QuestionOption[];
}

export default function TopicDetailPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params?.id ? Number(params.id) : null;
  
  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [questions, setQuestions] = useState<TopicQuestion[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (topicId) {
      fetchTopicData();
    }
  }, [topicId]);

  const fetchTopicData = async () => {
    try {
      setLoading(true);
      setError(null);

      const topicData = await topicApi.getById(topicId!);
      setTopic(topicData);

      const categoriesData = await categoryApi.getAll();
      setCategories(categoriesData || []);

      try {
        const questionsData = await topicApi.getQuestions(topicId!);
        const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];
        
        const formattedQuestions: TopicQuestion[] = questionsList.map((q: any) => ({
          question_id: q.id || q.question_id,
          question_text: q.question_text,
          question_type: q.question_type || 'multiple_choice',
          difficulty_level: q.difficulty_level || q.difficulty || 'medium',
          points: q.points || 1,
          exam_title: q.exam?.exam_title || q.exam_title,
          exam_id: q.exam?.id || q.exam_id,
          exam_duration: q.exam?.total_time,
          exam_category: q.exam?.category?.name || q.exam?.category?.category_name,
          status: q.status,
          explanation: q.explanation,
          options: q.options,
        }));

        setQuestions(formattedQuestions);
      } catch (qErr) {
        console.error("Failed to fetch questions from topic API:", qErr);

        try {
          const questionsData = await questionApi.getByTopic(topicId!);
          const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];

          const formattedQuestions: TopicQuestion[] = questionsList.map((q: any) => ({
            question_id: q.id || q.question_id,
            question_text: q.question_text,
            question_type: q.question_type || 'multiple_choice',
            difficulty_level: q.difficulty_level || q.difficulty || 'medium',
            points: q.points || 1,
            exam_title: q.exam?.exam_title || q.exam_title,
            exam_id: q.exam?.id || q.exam_id,
            exam_duration: q.exam?.total_time,
            exam_category: q.exam?.category?.name || q.exam?.category?.category_name,
            status: q.status,
            explanation: q.explanation,
            options: q.options,
          }));

          setQuestions(formattedQuestions);
        } catch (fallbackErr) {
          console.error("Question API also failed:", fallbackErr);
          setQuestions([]);
        }
      }

    } catch (err: any) {
      console.error("Failed to fetch topic data:", err);
      setError(err.message || "Failed to load topic details");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateExam = async () => {
    try {
      setGenerating(true);
      // We use the first approved question's category or default to 1
      const categoryId = topic?.category_id || (questions.length > 0 ? 1 : 1);
      
      const response = await topicApi.createExamFromTopic({
        topic_id: topicId!,
        category_id: categoryId,
        limit: questions.length
      });
      
      toast.success("Exam generated successfully!");
      // Redirect to the new exam questions page
      if (response.exam?.id) {
        router.push(`/admin/exams/${response.exam.id}/questions`);
      }
    } catch (err: any) {
      console.error("Failed to generate exam:", err);
      toast.error(err.message || "Failed to generate exam");
    } finally {
      setGenerating(false);
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'approved': return <CheckCircle className="h-3 w-3 text-green-500" />;
      case 'pending': return <AlertCircle className="h-3 w-3 text-yellow-500" />;
      case 'rejected': return <XCircle className="h-3 w-3 text-red-500" />;
      default: return null;
    }
  };

  const getDifficultyColor = (diff: string) => {
    const colors: Record<string, string> = {
      easy: 'bg-green-100 text-green-700',
      medium: 'bg-yellow-100 text-yellow-700',
      hard: 'bg-red-100 text-red-700',
    };
    return colors[diff] || colors.medium;
  };

  const questionStats = {
    total: questions.length,
    approved: questions.filter(q => q.status === 'approved').length,
    pending: questions.filter(q => q.status === 'pending').length,
    rejected: questions.filter(q => q.status === 'rejected').length,
    totalPoints: questions.reduce((sum, q) => sum + q.points, 0),
    uniqueExams: new Set(questions.map(q => q.exam_id).filter(Boolean)).size,
    categoryDistribution: questions.reduce((acc, q) => {
      const cat = q.exam_category || "Uncategorized";
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    }, {} as Record<string, number>),
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          <p className="text-slate-500">Loading topic...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.push("/admin/topics")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Topics
          </Button>
        </div>
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <p className="text-red-600">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.push("/admin/topics")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Topics
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {topic?.topic_name || topic?.name || `Topic #${topicId}`}
            </h1>
            <p className="text-slate-500">
              {questions.length} questions found
              {topic?.category_id && categories.find(c => c.id === topic.category_id) && (
                <span className="ml-2">
                  • Category: {categories.find(c => c.id === topic.category_id)?.category_name || categories.find(c => c.id === topic.category_id)?.name}
                </span>
              )}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            className="bg-[#594fb6] hover:bg-[#4a42a0] text-white shadow-md transition-all hover:scale-105 active:scale-95"
            onClick={handleGenerateExam}
            disabled={generating || questions.length === 0}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-2" />
                Generate Exam from Topic
              </>
            )}
          </Button>

          <div className="flex items-center gap-2 border border-slate-200 rounded-lg p-1 bg-white">
            <Button
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className={viewMode === 'list' ? 'bg-[#594fb6]' : ''}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className={viewMode === 'grid' ? 'bg-[#594fb6]' : ''}
            >
              <Grid className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Topic Info Card */}
      {topic && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              {topic.category_id && (
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-slate-400" />
                  <span className="text-sm text-slate-600">
                    Category: {categories.find(c => c.id === topic.category_id)?.category_name || 'Unknown'}
                  </span>
                </div>
              )}
              {topic.difficulty && (
                <Badge variant="outline" className="capitalize">
                  Difficulty: {topic.difficulty}
                </Badge>
              )}
              {topic.is_active !== undefined && (
                <Badge className={topic.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'}>
                  {topic.is_active ? 'Active' : 'Inactive'}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Question Stats Summary */}
      {questions.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Card className="border-0 shadow-sm">
            <CardContent className="p-3">
              <div className="text-xs text-slate-500">Total</div>
              <div className="text-lg font-bold text-slate-900">{questionStats.total}</div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-3">
              <div className="text-xs text-green-600">Approved</div>
              <div className="text-lg font-bold text-green-700">{questionStats.approved}</div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-3">
              <div className="text-xs text-yellow-600">Pending</div>
              <div className="text-lg font-bold text-yellow-700">{questionStats.pending}</div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-3">
              <div className="text-xs text-blue-600">Total Points</div>
              <div className="text-lg font-bold text-blue-700">{questionStats.totalPoints}</div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-3">
              <div className="text-xs text-purple-600">Source Exams</div>
              <div className="text-lg font-bold text-purple-700">{questionStats.uniqueExams}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Category Distribution Summary */}
      {questions.length > 0 && Object.keys(questionStats.categoryDistribution).length > 0 && (
        <Card className="border-0 shadow-sm bg-slate-50/50 mb-6">
          <CardHeader className="py-3 px-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-700">
              <Tag className="h-4 w-4 text-[#594fb6]" />
              Exam Category Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-1">
            <div className="flex flex-wrap gap-2">
              {Object.entries(questionStats.categoryDistribution).map(([cat, count]) => (
                <div key={cat} className="flex items-center gap-2 bg-white border border-slate-200 rounded-full px-3 py-1.5 text-xs shadow-sm">
                  <span className="font-semibold text-slate-700">{cat}</span>
                  <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-[#594fb6]/10 text-[#594fb6] border-none font-bold">
                    {count} Qs
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Questions Display */}
      {questions.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center h-64 text-slate-400">
            <BookOpen className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">No questions found</p>
            <p className="text-sm">This topic doesn&apos;t have any questions yet</p>
          </CardContent>
        </Card>
      ) : viewMode === 'list' ? (
        <Card className="border-0 shadow-sm">
          <CardHeader className="bg-white border-b border-slate-50">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-500" />
              Questions ({questions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/50">
                  <tr>
                    <th className="text-left p-3 font-medium w-12">#</th>
                    <th className="text-left p-3 font-medium">Question</th>
                    <th className="text-left p-3 font-medium">Type</th>
                    <th className="text-left p-3 font-medium">Difficulty</th>
                    <th className="text-right p-3 font-medium">Points</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-left p-3 font-medium">Source Exam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="p-3 text-slate-400 font-mono text-xs">{idx + 1}</td>
                      <td className="p-3 font-medium text-slate-900 max-w-md">
                        <div>
                          {q.question_text.length > 100 ? (
                            <span title={q.question_text}>
                              {q.question_text.substring(0, 100)}...
                            </span>
                          ) : (
                            q.question_text
                          )}
                          {q.options && q.options.length > 0 && (
                            <div className="mt-1.5 space-y-0.5">
                              {q.options.map((opt: any, oi: number) => (
                                <div key={oi} className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <span className="font-mono font-bold text-slate-400 w-4 shrink-0">{String.fromCharCode(65 + oi)}.</span>
                                  <span className="truncate">{opt.option_text}</span>
                                  {opt.is_correct && <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />}
                                </div>
                              ))}
                            </div>
                          )}
                          {q.explanation && (
                            <div className="mt-1 text-xs text-slate-400 truncate max-w-sm" title={q.explanation}>
                              {q.explanation}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className="capitalize text-xs">
                          {q.question_type?.replace('_', ' ') || 'multiple_choice'}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge className={`${getDifficultyColor(q.difficulty_level)} text-xs`}>
                          {q.difficulty_level}
                        </Badge>
                      </td>
                      <td className="p-3 text-right text-slate-600 font-medium">{q.points}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          {getStatusIcon(q.status)}
                          <Badge
                            variant={
                              q.status === 'approved' ? 'default' :
                              q.status === 'pending' ? 'secondary' : 'destructive'
                            }
                            className="text-xs capitalize"
                          >
                            {q.status || 'unknown'}
                          </Badge>
                        </div>
                      </td>
                      <td className="p-3 text-slate-500 text-sm">
                        {q.exam_title ? (
                          <div className="space-y-1">
                            <div className="font-semibold text-[#594fb6] hover:underline cursor-pointer" onClick={() => router.push(`/admin/exams/${q.exam_id}/questions`)}>
                              {q.exam_title}
                            </div>
                            <div className="flex items-center gap-2 text-[10px]">
                              {q.exam_duration && (
                                <span className="flex items-center gap-0.5 text-slate-400">
                                  <Clock className="h-2.5 w-2.5" />
                                  {q.exam_duration}m
                                </span>
                              )}
                              {q.exam_category && (
                                <Badge variant="outline" className="text-[9px] py-0 h-4 bg-purple-50 text-purple-600 border-purple-100 font-bold uppercase tracking-tight">
                                  {q.exam_category}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-300 italic text-xs">No exam linkage</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {questions.map((q, idx) => (
            <Card key={idx} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize text-xs">
                      {q.question_type?.replace('_', ' ') || 'multiple_choice'}
                    </Badge>
                    <Badge className={`${getDifficultyColor(q.difficulty_level)} text-xs`}>
                      {q.difficulty_level}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    {getStatusIcon(q.status)}
                    <span className="text-xs text-slate-400">#{idx + 1}</span>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900 line-clamp-3">
                  {q.question_text}
                </p>
                {q.options && q.options.length > 0 && (
                  <div className="space-y-1">
                    {q.options.map((opt: any, oi: number) => (
                      <div key={oi} className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-slate-400 w-4 shrink-0">{String.fromCharCode(65 + oi)}.</span>
                        <span className="truncate">{opt.option_text}</span>
                        {opt.is_correct && <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <Award className="h-3 w-3" />
                    {q.points} pts
                  </div>
                  {q.status && (
                    <Badge
                      variant={
                        q.status === 'approved' ? 'default' :
                        q.status === 'pending' ? 'secondary' : 'destructive'
                      }
                      className="text-xs capitalize"
                    >
                      {q.status}
                    </Badge>
                  )}
                </div>
                {q.explanation && (
                  <div className="text-xs text-slate-400 line-clamp-2 border-l-2 border-slate-200 pl-2">
                    {q.explanation}
                  </div>
                )}
                {q.exam_title && (
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <FileText className="h-3 w-3" />
                      <span className="truncate font-medium">{q.exam_title}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      {q.exam_duration && (
                        <span className="flex items-center gap-0.5">
                          <Clock className="h-3 w-3" />
                          {q.exam_duration}min
                        </span>
                      )}
                      {q.exam_category && <span>{q.exam_category}</span>}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
