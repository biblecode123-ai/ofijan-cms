"use client";

import React, { useEffect, useState } from "react";
import { questionApi, categoryApi, examApi, type Question, type Topic, type Exam } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from "@/lib/charts";
import { 
  TrendingUp, 
  FileQuestion, 
  Clock, 
  Users, 
  Eye, 
  Plus, 
  Loader2,
  BookOpen,
  Target,
  Calendar,
  Award,
  ChevronRight
} from "lucide-react";

interface TopicAnalytics {
  id: number;
  topic_name: string;
  question_count: number;
  popularity_score: number;
  category?: {
    id: number;
    category_name: string;
  };
  tags: string[];
  learning_objectives_count: number;
  recent_activity: number;
  exam_usage_count: number;
  difficulty_distribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
  created_at: string;
  updated_at: string;
}

interface TopicQuestionsResponse {
  success: boolean;
  data: Question[];
  pagination: {
    current_page: number;
    per_page: number;
    total: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
  meta?: { pagination?: TopicQuestionsResponse["pagination"] };
}

interface ExamCreationData {
  exam_title: string;
  category_id: number;
  exam_type: "practice" | "test" | "gaming" | "study";
  total_time: number;
  use_all_questions?: boolean;
  question_count?: number;
  randomize_questions?: boolean;
  is_active?: boolean;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export default function QuestionTopicAnalytics() {
  const [analytics, setAnalytics] = useState<TopicAnalytics[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [examCategories, setExamCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Dialog states
  const [selectedTopic, setSelectedTopic] = useState<TopicAnalytics | null>(null);
  const [topicQuestions, setTopicQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionsPage, setQuestionsPage] = useState(1);
  const [questionsPagination, setQuestionsPagination] = useState<any>(null);
  
  // Exam creation states
  const [examDialogOpen, setExamDialogOpen] = useState(false);
  const [examCreating, setExamCreating] = useState(false);
  const [examData, setExamData] = useState<ExamCreationData>({
    exam_title: "",
    category_id: 0,
    exam_type: "practice",
    total_time: 60,
    use_all_questions: true,
    question_count: 20,
    randomize_questions: false,
    is_active: true,
  });

  // Filter states
  const [limit, setLimit] = useState(5);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');

  useEffect(() => {
    fetchAnalytics();
    fetchExamCategories();
  }, [limit, includeInactive, difficultyFilter]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const data = await questionApi.getQuestionsByTopicAnalytics(limit, includeInactive);
      // Filter out topics with 0 questions - a topic should not exist without questions
      const list = Array.isArray(data) ? data : (data?.data || []);
      const topicsWithQuestions = list.filter((topic: TopicAnalytics) => topic.question_count > 0);
      setAnalytics(topicsWithQuestions);
    } catch (err) {
      setError("Failed to fetch topic analytics");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExamCategories = async () => {
    try {
      const categories = await categoryApi.getAll();
      setExamCategories(categories);
    } catch (err) {
      console.error("Failed to fetch exam categories:", err);
    }
  };

  const handleTopicClick = async (topic: TopicAnalytics) => {
    setSelectedTopic(topic);
    setQuestionsLoading(true);
    setQuestionsPage(1);
    
    try {
      const response: TopicQuestionsResponse = await questionApi.getTopicQuestions(
        topic.id, 
        1, 
        20, 
        false, 
        'created_at', 
        'desc',
        difficultyFilter === 'all' ? undefined : difficultyFilter
      );
      setTopicQuestions(response.data || []);
      setQuestionsPagination(response.pagination || response.meta?.pagination || null);
    } catch (err) {
      toast.error("Failed to fetch topic questions");
      console.error(err);
    } finally {
      setQuestionsLoading(false);
    }
  };

  const loadMoreQuestions = async (page: number) => {
    if (!selectedTopic) return;
    
    setQuestionsLoading(true);
    try {
      const response: TopicQuestionsResponse = await questionApi.getTopicQuestions(
        selectedTopic.id, 
        page, 
        20, 
        false, 
        'created_at', 
        'desc',
        difficultyFilter === 'all' ? undefined : difficultyFilter
      );
      setTopicQuestions(response.data || []);
      setQuestionsPagination(response.pagination || response.meta?.pagination || null);
      setQuestionsPage(page);
    } catch (err) {
      toast.error("Failed to load more questions");
      console.error(err);
    } finally {
      setQuestionsLoading(false);
    }
  };

  const handleCreateExam = async () => {
    if (!selectedTopic) return;

    try {
      setExamCreating(true);
      
      const title = examData.exam_title || `${selectedTopic.topic_name} Exam`;

      await examApi.create({
        exam_title: title,
        description: `Exam generated from topic: ${selectedTopic.topic_name}`,
        category_id: Number(examData.category_id),
        total_time: examData.total_time,
        topic_id: selectedTopic.id,
        is_active: examData.is_active,
      });
      
      toast.success("Exam created successfully!");
      setExamDialogOpen(false);
      
      // Reset form
      setExamData({
        exam_title: "",
        category_id: 0,
        exam_type: "practice",
        total_time: 60,
        use_all_questions: true,
        question_count: 20,
        randomize_questions: false,
        is_active: true,
      });
    } catch (err) {
      toast.error("Failed to create exam");
      console.error(err);
    } finally {
      setExamCreating(false);
    }
  };

  const chartData = analytics.map(topic => ({
    name: topic.topic_name.length > 15 ? topic.topic_name.substring(0, 15) + "..." : topic.topic_name,
    questions: topic.question_count,
    popularity: Math.round(topic.popularity_score / 10), // Scale down for better visualization
    recent: topic.recent_activity,
  }));

  const pieData = analytics.map(topic => ({
    name: topic.topic_name,
    value: topic.question_count,
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-red-600 p-8">
        <p>{error}</p>
        <Button onClick={fetchAnalytics} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Filters */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Question Topic Analytics</h1>
          <p className="text-muted-foreground">
            Analyze question distribution across topics and create targeted exams
          </p>
        </div>
        
        <div className="flex gap-4 items-center">
          <div className="flex items-center space-x-2">
            <Label htmlFor="limit">Topics to show:</Label>
            <Select value={limit.toString()} onValueChange={(value) => setLimit(Number(value))}>
              <SelectTrigger className="w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="15">15</SelectItem>
                <SelectItem value="20">20</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center space-x-2">
            <Label htmlFor="difficulty">Difficulty:</Label>
            <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="easy">Easy</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="includeInactive" 
              checked={includeInactive}
              onCheckedChange={(checked: boolean) => setIncludeInactive(checked)}
            />
            <Label htmlFor="includeInactive">Include inactive</Label>
          </div>
          
          <Button onClick={fetchAnalytics} variant="outline">
            Refresh
          </Button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart className="h-5 w-5" />
              Topic Performance Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="questions" fill="#8884d8" name="Questions" />
                <Bar dataKey="popularity" fill="#82ca9d" name="Popularity Score" />
                <Bar dataKey="recent" fill="#ffc658" name="Recent Activity" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5" />
              Question Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Topics List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Popular Topics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics.map((topic, index) => (
              <div
                key={topic.id}
                className="border rounded-lg p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => handleTopicClick(topic)}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-lg">{topic.topic_name}</h3>
                      <Badge variant="secondary">#{index + 1}</Badge>
                      {topic.category && (
                        <Badge variant="outline">{topic.category.category_name}</Badge>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <FileQuestion className="h-4 w-4 text-blue-500" />
                        <span>{topic.question_count} questions</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-4 w-4 text-green-500" />
                        <span>Score: {Math.round(topic.popularity_score)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Target className="h-4 w-4 text-purple-500" />
                        <span>{topic.exam_usage_count} exams</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Award className="h-4 w-4 text-orange-500" />
                        <span>{topic.difficulty_distribution?.easy || 0} Easy</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Award className="h-4 w-4 text-yellow-500" />
                        <span>{topic.difficulty_distribution?.medium || 0} Medium</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Award className="h-4 w-4 text-red-500" />
                        <span>{topic.difficulty_distribution?.hard || 0} Hard</span>
                      </div>
                    </div>
                    
                    {topic.tags && topic.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {topic.tags.slice(0, 5).map((tag, tagIndex) => (
                          <Badge key={tagIndex} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {topic.tags.length > 5 && (
                          <Badge variant="outline" className="text-xs">
                            +{topic.tags.length - 5} more
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Topic Questions Dialog */}
      <Dialog open={!!selectedTopic} onOpenChange={(open) => !open && setSelectedTopic(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              {selectedTopic?.topic_name} - Questions
            </DialogTitle>
            <DialogDescription>
              {selectedTopic?.id === 0
                ? "Questions that are not assigned to any topic"
                : "View all questions for this topic and create targeted exams"}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Topic Info */}
            {selectedTopic && (
              <div className="bg-muted p-4 rounded-lg">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Total Questions:</span>
                    <p>{selectedTopic.question_count}</p>
                  </div>
                  <div>
                    <span className="font-medium">Popularity Score:</span>
                    <p>{Math.round(selectedTopic.popularity_score)}</p>
                  </div>
                  <div>
                    <span className="font-medium">Exam Usage:</span>
                    <p>{selectedTopic.exam_usage_count} exams</p>
                  </div>
                  <div>
                    <span className="font-medium">Learning Objectives:</span>
                    <p>{selectedTopic.learning_objectives_count}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-between items-center">
              <div className="text-sm text-muted-foreground">
                {questionsPagination && (
                  <>
                    Showing {((questionsPagination.current_page - 1) * questionsPagination.per_page) + 1}-
                    {Math.min(questionsPagination.current_page * questionsPagination.per_page, questionsPagination.total)} of {questionsPagination.total} questions
                  </>
                )}
              </div>
              
              {selectedTopic?.id !== 0 && (
              <Dialog open={examDialogOpen} onOpenChange={setExamDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Exam from Topic
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Exam from {selectedTopic?.topic_name}</DialogTitle>
                    <DialogDescription>
                      Create a new exam using questions from this topic
                    </DialogDescription>
                  </DialogHeader>
                  
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="exam_title">Exam Title</Label>
                      <Input
                        id="exam_title"
                        value={examData.exam_title}
                        onChange={(e) => setExamData({ ...examData, exam_title: e.target.value })}
                        placeholder={`${selectedTopic?.topic_name} Exam`}
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="category_id">Exam Category</Label>
                      <Select 
                        value={examData.category_id.toString()} 
                        onValueChange={(value) => setExamData({ ...examData, category_id: Number(value) })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {examCategories.map((category) => (
                            <SelectItem key={category.id} value={category.id.toString()}>
                              {category.category_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="exam_type">Exam Type</Label>
                        <Select 
                          value={examData.exam_type} 
                          onValueChange={(value: any) => setExamData({ ...examData, exam_type: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="practice">Practice</SelectItem>
                            <SelectItem value="test">Test</SelectItem>
                            <SelectItem value="gaming">Gaming</SelectItem>
                            <SelectItem value="study">Study</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label htmlFor="total_time">Duration (minutes)</Label>
                        <Input
                          id="total_time"
                          type="number"
                          value={examData.total_time}
                          onChange={(e) => setExamData({ ...examData, total_time: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    

                    <div className="space-y-2">
                      <Checkbox
                        id="use_all_questions"
                        checked={examData.use_all_questions}
                        onCheckedChange={(checked: boolean) => setExamData({ ...examData, use_all_questions: checked })}
                      />
                      <Label htmlFor="use_all_questions">Use all questions from topic</Label>
                    </div>
                    
                    {!examData.use_all_questions && (
                      <div>
                        <Label htmlFor="question_count">Number of Questions</Label>
                        <Input
                          id="question_count"
                          type="number"
                          value={examData.question_count}
                          onChange={(e) => setExamData({ ...examData, question_count: Number(e.target.value) })}
                          max={selectedTopic?.question_count}
                        />
                      </div>
                    )}
                    
                    <div className="space-y-2">
                      <Checkbox
                        id="randomize_questions"
                        checked={examData.randomize_questions}
                        onCheckedChange={(checked: boolean) => setExamData({ ...examData, randomize_questions: checked })}
                      />
                      <Label htmlFor="randomize_questions">Randomize question order</Label>
                    </div>
                  </div>
                  
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setExamDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleCreateExam} disabled={examCreating}>
                      {examCreating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Create Exam
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              )}
            </div>

            {/* Questions List */}
            <div className="space-y-2">
              {questionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                topicQuestions.map((question) => (
                  <div key={question.id} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium">{question.question_text}</h4>
                      {question.status && (
                        <Badge variant={question.status === 'approved' ? "default" : "secondary"}>
                          {question.status === 'approved' ? "Approved" : "Pending"}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Type: {question.question_type}</span>
                      <span>Points: {question.points || 1}</span>
                      {question.topic && <span>Topic: {question.topic.topic_name}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Pagination */}
            {questionsPagination && questionsPagination.total_pages > 1 && (
              <div className="flex justify-center gap-2">
                <Button
                  variant="outline"
                  disabled={!questionsPagination.has_prev}
                  onClick={() => loadMoreQuestions(questionsPage - 1)}
                >
                  Previous
                </Button>
                <span className="flex items-center px-4">
                  Page {questionsPage} of {questionsPagination.total_pages}
                </span>
                <Button
                  variant="outline"
                  disabled={!questionsPagination.has_next}
                  onClick={() => loadMoreQuestions(questionsPage + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
