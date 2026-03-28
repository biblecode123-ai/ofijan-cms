import React from "react";
import { ExamResults } from "@/components/exam/exam-results";

export default function ExamResultsPage({ params }: { params: { id: string } }) {
  // Pass the id from url parameters nicely
  return (
    <div className="container mx-auto py-8">
      <ExamResults examId={parseInt(params.id, 10)} />
    </div>
  );
}
