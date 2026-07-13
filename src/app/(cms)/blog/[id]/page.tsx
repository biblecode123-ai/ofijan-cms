"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { blogApi, type Post, type PostCategory } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { SafeHTML } from "@/components/ui/safe-html";
import {
    ArrowLeft,
    Calendar,
    Clock,
    User,
    Tag,
    Share2,
    Bookmark,
    MessageSquare,
    Eye,
    Sparkles,
    Bot,
    Lightbulb,
    BookOpen,
    Loader2,
    Send
} from "lucide-react";
import { toast } from "sonner";
import { AIChatButton } from "@/components/ai/ai-chat";
import { safeRender } from "@/lib/utils/safe-render";

export default function BlogPostPage() {
    const params = useParams();
    const router = useRouter();
    const postId = params?.id as string;

    const [post, setPost] = useState<Post | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // AI Features
    const [summary, setSummary] = useState<string>("");
    const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
    const [showAISummary, setShowAISummary] = useState(false);
    const [aiQuestions, setAiQuestions] = useState<string[]>([]);
    const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);

    // Blog Interactions
    const [isLiked, setIsLiked] = useState(false);
    const [likesCount, setLikesCount] = useState(0);
    const [commentsCount, setCommentsCount] = useState(0);
    const [sharesCount, setSharesCount] = useState(0);
    const [commentText, setCommentText] = useState("");
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);

    useEffect(() => {
        async function fetchPost() {
            if (!postId) return;

            try {
                setLoading(true);
                const data = await blogApi.getPostById(parseInt(postId));
                setPost(data);
                // Initialize interaction counts
                setIsLiked((data as any).is_liked || false);
                setLikesCount((data as any).likes_count || 0);
                setCommentsCount((data as any).comments_count || 0);
                setSharesCount((data as any).shares_count || 0);
            } catch (err: any) {
                console.error("Failed to fetch post:", err);
                setError(err.message || "Failed to load blog post");
            } finally {
                setLoading(false);
            }
        }

        fetchPost();
    }, [postId]);

    const handleLike = async () => {
        if (!post?.id) return;

        try {
            if (isLiked) {
                await blogApi.unlikePost(post.id);
                setIsLiked(false);
                setLikesCount(prev => prev - 1);
                toast.success("Post unliked");
            } else {
                const response = await blogApi.likePost(post.id);
                setIsLiked(true);
                setLikesCount(response.likes_count || likesCount + 1);
                toast.success("Post liked!");
            }
        } catch (error: any) {
            console.error("Error toggling like:", error);
            toast.error(error.message || "Failed to update like status");
        }
    };

    const handleAddComment = async () => {
        if (!post?.id || !commentText.trim()) return;

        try {
            setIsSubmittingComment(true);
            await blogApi.addComment(post.id, { content: commentText.trim() });
            setCommentText("");
            setCommentsCount(prev => prev + 1);
            toast.success("Comment added successfully");
        } catch (error: any) {
            console.error("Error adding comment:", error);
            toast.error(error.message || "Failed to add comment");
        } finally {
            setIsSubmittingComment(false);
        }
    };

    const handleShare = async (platform: string) => {
        if (!post?.id) return;

        try {
            const response = await blogApi.sharePost(post.id, platform);
            setSharesCount(response.shares_count || sharesCount + 1);
            toast.success(`Post shared to ${platform}!`);
        } catch (error: any) {
            console.error("Error sharing post:", error);
            toast.error(error.message || "Failed to share post");
        }
    };

    const generateSummary = async () => {
        if (!post?.id) return;

        setIsGeneratingSummary(true);
        try {
            const response = await blogApi.generateSummary(post.id);
            if (response.summary) {
                setSummary(response.summary);
                setShowAISummary(true);
                toast.success("Summary generated!");
            } else {
                throw new Error("Failed to generate summary");
            }
        } catch (error: any) {
            console.error("[AI] Error generating summary:", error);
            toast.error(error.message || "Failed to generate summary");
        } finally {
            setIsGeneratingSummary(false);
        }
    };

    const generateAIQuestions = async () => {
        if (!post?.id) return;

        setIsGeneratingQuestions(true);
        try {
            const response = await blogApi.generateStudyQuestions(post.id);
            if (response.questions) {
                setAiQuestions(response.questions);
                toast.success("Study questions generated!");
            } else {
                throw new Error("Failed to generate questions");
            }
        } catch (error: any) {
            console.error("[AI] Error generating questions:", error);
            toast.error(error.message || "Failed to generate questions");
        } finally {
            setIsGeneratingQuestions(false);
        }
    };

    const handleAskAI = (question: string) => {
        // This would trigger the AI chat with the question
        toast.info(`AI Chat would answer: "${question}"`);
    };

    if (loading) {
        return (
            <div className="container mx-auto py-8 max-w-4xl">
                <div className="flex items-center justify-center min-h-[400px]">
                    <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
                </div>
            </div>
        );
    }

    if (error || !post) {
        return (
            <div className="container mx-auto py-8 max-w-4xl">
                <Button variant="ghost" asChild className="mb-4">
                    <Link href="/blog">
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Back to Blog
                    </Link>
                </Button>
                <Card>
                    <CardContent className="py-12 text-center">
                        <h2 className="text-2xl font-bold text-red-500">Post Not Found</h2>
                        <p className="text-muted-foreground mt-2">{error || "The blog post you're looking for doesn't exist."}</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
            {/* Navigation */}
            <div className="border-b bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
                <div className="container mx-auto px-4 py-3 max-w-4xl">
                    <div className="flex items-center justify-between">
                        <Button variant="ghost" asChild>
                            <Link href="/blog" className="flex items-center gap-2">
                                <ArrowLeft className="h-4 w-4" />
                                Back to Blog
                            </Link>
                        </Button>

                        <div className="flex items-center gap-2">
                            <Button 
                                variant={isLiked ? "default" : "ghost"} 
                                size="icon" 
                                onClick={handleLike}
                                className={isLiked ? "text-red-500" : ""}
                            >
                                <Bookmark className="h-4 w-4" fill={isLiked ? "currentColor" : "none"} />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleShare("facebook")}>
                                <Share2 className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-4 py-8 max-w-4xl">
                {/* Header */}
                <article className="mb-12">
                    {/* Category & Tags */}
                    <div className="flex flex-wrap gap-2 mb-4">
                        {post.category_id && (
                            <Badge variant="secondary" className="bg-violet-100 text-violet-700">
                                <Tag className="h-3 w-3 mr-1" />
                                {typeof post.category_id === 'object'
                                    ? safeRender((post.category_id as any)?.name || (post.category_id as any)?.slug || 'Category')
                                    : post.category_id}
                            </Badge>
                        )}
                        {post.status && (
                            <Badge variant="outline">{post.status}</Badge>
                        )}
                    </div>

                    {/* Title */}
                    <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                        {post.title}
                    </h1>

                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-6">
                        <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8">
                                <AvatarImage src={post.author?.avatar} />
                                <AvatarFallback>
                                    <User className="h-4 w-4" />
                                </AvatarFallback>
                            </Avatar>
                            <span>{post.author?.name || "Unknown Author"}</span>
                        </div>

                        <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            {post.created_at ? new Date(post.created_at).toLocaleDateString() : "N/A"}
                        </div>

                        {post.read_time && (
                            <div className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                {post.read_time} min read
                            </div>
                        )}
                    </div>

                    {/* Featured Image */}
                    {post.featured_image && (
                        <div className="mb-8 rounded-xl overflow-hidden">
                            <img
                                src={post.featured_image}
                                alt={post.title}
                                className="w-full h-64 md:h-96 object-cover"
                            />
                        </div>
                    )}

                    {/* Content */}
                    <div className="prose prose-lg dark:prose-invert max-w-none">
                        {post.content ? (
                            <SafeHTML html={post.content} />
                        ) : (
                            <p className="text-muted-foreground">No content available.</p>
                        )}
                    </div>

                    {/* Interaction Bar */}
                    <div className="flex items-center justify-between py-4 border-t border-slate-200 dark:border-slate-800 mt-8">
                        <div className="flex items-center gap-6">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleLike}
                                className={isLiked ? "text-red-500" : ""}
                            >
                                <Bookmark className={`h-4 w-4 mr-2 ${isLiked ? "fill-current" : ""}`} />
                                {likesCount} Likes
                            </Button>
                            <Button variant="ghost" size="sm">
                                <MessageSquare className="h-4 w-4 mr-2" />
                                {commentsCount} Comments
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleShare("twitter")}>
                                <Share2 className="h-4 w-4 mr-2" />
                                {sharesCount} Shares
                            </Button>
                        </div>
                    </div>

                    {/* Comment Input Section */}
                    <div className="mt-6">
                        <div className="flex gap-3">
                            <Avatar className="h-10 w-10">
                                <AvatarFallback>
                                    <User className="h-4 w-4" />
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 space-y-2">
                                <Textarea
                                    placeholder="Add a comment..."
                                    value={commentText}
                                    onChange={(e) => setCommentText(e.target.value)}
                                    rows={3}
                                    className="resize-none"
                                />
                                <div className="flex justify-end">
                                    <Button
                                        size="sm"
                                        onClick={handleAddComment}
                                        disabled={!commentText.trim() || isSubmittingComment}
                                    >
                                        {isSubmittingComment ? (
                                            <>
                                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                Posting...
                                            </>
                                        ) : (
                                            <>
                                                <Send className="h-4 w-4 mr-2" />
                                                Post Comment
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </article>

                {/* AI Study Assistant Section */}
                <section className="mb-12">
                    <div className="bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/20 dark:to-indigo-950/20 rounded-xl p-6 border border-violet-200 dark:border-violet-800">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-violet-100 dark:bg-violet-900 rounded-lg">
                                <Sparkles className="h-6 w-6 text-violet-600" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">AI Study Assistant</h2>
                                <p className="text-sm text-muted-foreground">Get personalized help understanding this content</p>
                            </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-4">
                            {/* Quick Summary */}
                            <Card className="border-violet-200 dark:border-violet-800">
                                <CardContent className="pt-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <BookOpen className="h-5 w-5 text-violet-600" />
                                        <h3 className="font-semibold">Quick Summary</h3>
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-4">
                                        Get an AI-generated summary to quickly grasp the main ideas.
                                    </p>
                                    {showAISummary ? (
                                        <div className="bg-white dark:bg-slate-900 rounded-lg p-3 text-sm max-h-40 overflow-y-auto">
                                            {summary}
                                        </div>
                                    ) : (
                                        <Button
                                            className="w-full bg-violet-600 hover:bg-violet-700"
                                            onClick={generateSummary}
                                            disabled={isGeneratingSummary}
                                        >
                                            {isGeneratingSummary ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                    Generating...
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="h-4 w-4 mr-2" />
                                                    Generate Summary
                                                </>
                                            )}
                                        </Button>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Study Questions */}
                            <Card className="border-violet-200 dark:border-violet-800">
                                <CardContent className="pt-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Lightbulb className="h-5 w-5 text-violet-600" />
                                        <h3 className="font-semibold">Study Questions</h3>
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-4">
                                        AI-generated questions to test your understanding.
                                    </p>

                                    {aiQuestions.length > 0 ? (
                                        <div className="space-y-2 mb-4">
                                            {aiQuestions.map((question, index) => (
                                                <Button
                                                    key={index}
                                                    variant="outline"
                                                    className="w-full text-left text-sm justify-start h-auto py-2"
                                                    onClick={() => handleAskAI(question)}
                                                >
                                                    <MessageSquare className="h-3 w-3 mr-2 flex-shrink-0 mt-0.5" />
                                                    {question}
                                                </Button>
                                            ))}
                                        </div>
                                    ) : (
                                        <Button
                                            className="w-full bg-violet-600 hover:bg-violet-700"
                                            onClick={generateAIQuestions}
                                            disabled={isGeneratingQuestions}
                                        >
                                            {isGeneratingQuestions ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                    Generating...
                                                </>
                                            ) : (
                                                <>
                                                    <Lightbulb className="h-4 w-4 mr-2" />
                                                    Generate Questions
                                                </>
                                            )}
                                        </Button>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* Related Posts */}
                {post.tags && post.tags.length > 0 && (
                    <section className="mb-8">
                        <h2 className="text-xl font-bold mb-4">Related Topics</h2>
                        <div className="flex flex-wrap gap-2">
                            {post.tags.map((tag: any, index: number) => (
                                <Badge key={typeof tag === 'string' ? tag : tag.id || index} variant="outline" className="cursor-pointer hover:bg-slate-100">
                                    {typeof tag === 'string' ? tag : safeRender(tag.name || tag.slug || tag.id || 'Tag')}
                                </Badge>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* Floating AI Chat Button */}
            <AIChatButton
                context={{
                    type: "blog",
                    title: post.title,
                    content: post.content
                }}
            />
        </div>
    );
}
