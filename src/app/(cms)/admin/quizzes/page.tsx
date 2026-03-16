"use client";

import React, { useEffect, useState } from "react";
import { dailyQuizApi, categoryApi, topicApi, type DailyQuiz, type ExamCategory, type Topic } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";

export default function AdminQuizzesPage() {
  const [quizzes, setQuizzes] = useState<DailyQuiz[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Create quiz dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newQuiz, setNewQuiz] = useState({
    title: "",
    quiz_date: "",
    category_id: 0 as number,
    topic_id: 0 as number,
    total_time: 10,
  });

  const fetchQuizzes = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await dailyQuizApi.getAll();
      
      let filteredData = data;
      if (search) {
        filteredData = data.filter(
          (q) =>
            q.title.toLowerCase().includes(search.toLowerCase()) ||
            q.id.toString().includes(search)
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setQuizzes(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch quizzes:", err);
      setError(err?.message || "Failed to load quizzes. Please try again.");
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoryApi.getAll();
      setCategories(data);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  };

  const fetchTopics = async () => {
    try {
      const data = await topicApi.getAll();
      setTopics(data);
    } catch (err) {
      console.error("Failed to fetch topics:", err);
    }
  };

  useEffect(() => {
    fetchQuizzes();
    fetchCategories();
    fetchTopics();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchQuizzes(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchQuizzes(page, searchQuery);
  };

  const handlePublish = async (quiz: DailyQuiz) => {
    try {
      await dailyQuizApi.publish(quiz.id);
      toast.success("Quiz published successfully");
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to publish quiz");
    }
  };

  const handleSendTelegram = async (quiz: DailyQuiz) => {
    try {
      await dailyQuizApi.sendTelegram(quiz.id);
      toast.success("Quiz sent via Telegram");
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to send quiz via Telegram");
    }
  };

  const handleDelete = async (quiz: DailyQuiz) => {
    if (!confirm(`Are you sure you want to delete "${quiz.title}"?`)) return;
    
    try {
      await dailyQuizApi.delete(quiz.id);
      toast.success("Quiz deleted successfully");
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete quiz");
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newQuiz.title) {
      toast.error("Please enter a quiz title");
      return;
    }
    
    if (!newQuiz.quiz_date) {
      toast.error("Please select a quiz date");
      return;
    }
    
    try {
      setIsCreating(true);
      await dailyQuizApi.create(newQuiz);
      toast.success("Quiz created successfully!");
      setIsCreateDialogOpen(false);
      setNewQuiz({
        title: "",
        quiz_date: "",
        category_id: 0,
        topic_id: 0,
        total_time: 10,
      });
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create quiz");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<DailyQuiz>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => <span className="text-slate-500">#{q.id}</span>,
    },
    {
      key: "title",
      header: "Title",
      render: (q) => (
        <div className="font-medium text-slate-900">{q.title}</div>
      ),
    },
    {
      key: "scheduled_date",
      header: "Scheduled",
      render: (q) => (
        <div className="text-slate-600">
          {q.scheduled_date ? new Date(q.scheduled_date).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      key: "is_published",
      header: "Status",
      render: (q) => (
        <Badge className={q.is_published ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}>
          {q.is_published ? "Published" : "Draft"}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (q) => (
        <div className="text-slate-600">
          {q.created_at ? new Date(q.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Daily Quizzes"
        description="Manage daily quiz content"
        columns={columns}
        data={quizzes}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search quizzes..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Create Quiz"
        onDelete={handleDelete}
        actions={[
          {
            label: "Publish",
            onClick: handlePublish,
          },
          {
            label: "Send Telegram",
            onClick: handleSendTelegram,
          },
        ]}
        emptyMessage="No quizzes found"
      />
      
      {/* Create Quiz Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create Quiz
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Quiz</DialogTitle>
            <DialogDescription>
              Create a new daily quiz.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateQuiz}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="title">Quiz Title</Label>
                <Input
                  id="title"
                  placeholder="Enter quiz title"
                  value={newQuiz.title}
                  onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="quiz_date">Quiz Date</Label>
                <Input
                  id="quiz_date"
                  type="date"
                  value={newQuiz.quiz_date}
                  onChange={(e) => setNewQuiz({ ...newQuiz, quiz_date: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="category">Category (Optional)</Label>
                  <select
                    id="category"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={newQuiz.category_id}
                    onChange={(e) => setNewQuiz({ ...newQuiz, category_id: Number(e.target.value) })}
                  >
                    <option value={0}>Any</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="topic">Topic (Optional)</Label>
                  <select
                    id="topic"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={newQuiz.topic_id}
                    onChange={(e) => setNewQuiz({ ...newQuiz, topic_id: Number(e.target.value) })}
                  >
                    <option value={0}>Any</option>
                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.topic_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="total_time">Total Time (minutes)</Label>
                <Input
                  id="total_time"
                  type="number"
                  min={1}
                  value={newQuiz.total_time}
                  onChange={(e) => setNewQuiz({ ...newQuiz, total_time: Number(e.target.value) })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Quiz"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
