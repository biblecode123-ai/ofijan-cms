"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MatchingQuestion } from "@/components/questions/MatchingQuestion";
import { toast } from "sonner";

export default function MatchingQuestionDemo() {
  // Sample data for demonstration
  const [leftItems] = useState([
    { id: 1, text: "Apple" },
    { id: 2, text: "Carrot" },
    { id: 3, text: "Milk" },
    { id: 4, text: "Bread" },
  ]);

  const [rightItems] = useState([
    { id: 10, text: "Fruit" },
    { id: 11, text: "Vegetable" },
    { id: 12, text: "Dairy" },
    { id: 13, text: "Grain" },
    { id: 14, text: "Meat" }, // Extra option
  ]);

  const [submittedAnswers, setSubmittedAnswers] = useState<{ left_id: number; right_id: number }[]>([]);

  const handleSubmit = (answers: { left_id: number; right_id: number }[]) => {
    setSubmittedAnswers(answers);
    
    // Format for display
    const formattedAnswers = answers.map(answer => {
      const leftItem = leftItems.find(item => item.id === answer.left_id);
      const rightItem = rightItems.find(item => item.id === answer.right_id);
      return `${leftItem?.text} -> ${rightItem?.text}`;
    });

    toast.success(`Answers submitted: ${formattedAnswers.join(", ")}`);
  };

  const handleReset = () => {
    setSubmittedAnswers([]);
    toast.info("Demo reset");
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Matching Question Component Demo</CardTitle>
          <p className="text-gray-600">
            This demonstrates the MatchingQuestion component with both dropdown and checkbox modes.
          </p>
        </CardHeader>
      </Card>

      <MatchingQuestion
        leftItems={leftItems}
        rightItems={rightItems}
        onSubmit={handleSubmit}
        onReset={handleReset}
        showResetButton={true}
        showShuffleButton={true}
      />

      {submittedAnswers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Submitted Answers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {submittedAnswers.map((answer, index) => {
                const leftItem = leftItems.find(item => item.id === answer.left_id);
                const rightItem = rightItems.find(item => item.id === answer.right_id);
                
                return (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <Badge variant="outline">Q{answer.left_id}</Badge>
                      <span className="font-medium">{leftItem?.text}</span>
                      <span className="text-gray-500">{'->'}</span>
                      <Badge variant="secondary">A{answer.right_id}</Badge>
                      <span className="font-medium">{rightItem?.text}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Submission Format:</strong> {JSON.stringify(submittedAnswers, null, 2)}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Component Features</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2">Layout Options</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>Dropdown mode: Select answers from dropdown menus</li>
                <li>Checkbox mode: Two-column layout with checkboxes</li>
                <li>Responsive design for mobile and desktop</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Validation Rules</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>Each question must have exactly one selected option</li>
                <li>Each option can only be used once</li>
                <li>Submit button disabled until all questions answered</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">User Experience</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>Visual feedback for selected matches</li>
                <li>Progress indicator showing completion status</li>
                <li>Shuffle button to randomize right-side options</li>
                <li>Reset button to clear all answers</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Technical Features</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>TypeScript with proper interfaces</li>
                <li>Uses existing UI components (shadcn/ui)</li>
                <li>Follows project styling patterns</li>
                <li>Returns data in required submission format</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
