"use client";

import dynamic from "next/dynamic";

// question-topic-analytics bundles recharts (~500KB) — keep it in its own chunk.
const QuestionTopicAnalytics = dynamic(
  () => import("@/components/admin/question-topic-analytics"),
  {
    ssr: false,
    loading: () => <div className="h-96 rounded-xl bg-slate-100 animate-pulse" />,
  }
);

export default function AdminQuestionsAnalyticsPage() {
  return <QuestionTopicAnalytics />;
}

export const metadata = {
  title: "Question Analytics | Admin",
  description: "Analyze question distribution across topics and create targeted exams",
};
