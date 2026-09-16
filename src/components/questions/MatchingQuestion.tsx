"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, RotateCcw, Shuffle } from "lucide-react";

interface MatchingItem {
  id: number;
  text: string;
}

interface MatchingQuestionProps {
  leftItems: MatchingItem[];
  rightItems: MatchingItem[];
  onSubmit: (answers: { left_id: number; right_id: number }[]) => void;
  onReset?: () => void;
  disabled?: boolean;
  showResetButton?: boolean;
  showShuffleButton?: boolean;
}

export function MatchingQuestion({
  leftItems,
  rightItems,
  onSubmit,
  onReset,
  disabled = false,
  showResetButton = true,
  showShuffleButton = true,
}: MatchingQuestionProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [shuffledRightItems, setShuffledRightItems] = useState<MatchingItem[]>(rightItems);
  const [isDropdownMode, setIsDropdownMode] = useState(true);

  // Shuffle right items on mount and when rightItems change
  useEffect(() => {
    const shuffled = [...rightItems].sort(() => Math.random() - 0.5);
    setShuffledRightItems(shuffled);
  }, [rightItems]);

  // Get used right item IDs
  const usedRightItemIds = new Set(Object.values(answers));

  // Check if all questions are answered
  const allQuestionsAnswered = leftItems.every(leftItem => answers[leftItem.id] !== undefined);

  // Check if submission should be disabled
  const isSubmitDisabled = disabled || !allQuestionsAnswered;

  // Handle dropdown selection change
  const handleDropdownChange = (leftId: number, rightId: string) => {
    if (rightId === "none" || rightId === "") {
      // Clear selection
      const newAnswers = { ...answers };
      delete newAnswers[leftId];
      setAnswers(newAnswers);
    } else {
      // Set new selection
      setAnswers(prev => ({ ...prev, [leftId]: parseInt(rightId) }));
    }
  };

  // Handle checkbox selection
  const handleCheckboxChange = (leftId: number, rightId: number, checked: boolean) => {
    if (checked) {
      // Add the mapping
      setAnswers(prev => ({ ...prev, [leftId]: rightId }));
    } else {
      // Remove the mapping
      const newAnswers = { ...answers };
      delete newAnswers[leftId];
      setAnswers(newAnswers);
    }
  };

  // Handle form submission
  const handleSubmit = () => {
    if (isSubmitDisabled) return;

    const submissionData = Object.entries(answers).map(([leftId, rightId]) => ({
      left_id: parseInt(leftId),
      right_id: rightId,
    }));

    onSubmit(submissionData);
  };

  // Handle reset
  const handleReset = () => {
    setAnswers({});
    if (onReset) {
      onReset();
    }
  };

  // Handle shuffle
  const handleShuffle = () => {
    const shuffled = [...shuffledRightItems].sort(() => Math.random() - 0.5);
    setShuffledRightItems(shuffled);
  };

  // Get right item text by ID
  const getRightItemText = (rightId: number) => {
    const item = rightItems.find(item => item.id === rightId);
    return item?.text || '';
  };

  // Render dropdown mode
  const renderDropdownMode = () => {
    return (
      <div className="border border-gray-300 rounded-lg p-4">
        <div className="grid grid-cols-2 gap-8">
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-gray-700 mb-3">Questions</h4>
          </div>
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-gray-700 mb-3">Select Answer</h4>
          </div>
        </div>
        {leftItems.map((leftItem) => {
          const selectedRightId = answers[leftItem.id];
          return (
            <div key={leftItem.id} className="flex items-center gap-4 p-3 border-b border-gray-200">
              <div className="flex-1">
                <span className="font-medium text-sm">{leftItem.id}. {leftItem.text}</span>
              </div>
              <div className="w-48">
                <Select
                  value={selectedRightId?.toString() || ""}
                  onValueChange={(value) => handleDropdownChange(leftItem.id, value)}
                  disabled={disabled}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="[ Select ▼ ]" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Select --</SelectItem>
                    {shuffledRightItems.map((rightItem) => (
                      <SelectItem
                        key={rightItem.id}
                        value={rightItem.id.toString()}
                        disabled={usedRightItemIds.has(rightItem.id) && selectedRightId !== rightItem.id}
                      >
                        {rightItem.text}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Render checkbox mode
  const renderCheckboxMode = () => {
    return (
      <div className="grid grid-cols-2 gap-8">
        {/* Left Column - Questions */}
        <div className="space-y-3">
          <h4 className="font-semibold text-sm text-gray-700 mb-3">Questions</h4>
          {leftItems.map((leftItem) => {
            const selectedRightId = answers[leftItem.id];
            const selectedRightText = selectedRightId ? getRightItemText(selectedRightId) : '';
            
            return (
              <div
                key={leftItem.id}
                className={`p-3 border rounded-lg transition-colors ${
                  selectedRightId ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="font-medium text-sm">{leftItem.id}.</span>
                  <div className="flex-1">
                    <p className="text-sm">{leftItem.text}</p>
                    {selectedRightText && (
                      <div className="mt-2 flex items-center gap-1 text-green-700">
                        <CheckCircle2 className="h-3 w-3" />
                        <span className="text-xs font-medium">✅ {selectedRightText}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column - Options */}
        <div className="space-y-3">
          <h4 className="font-semibold text-sm text-gray-700 mb-3">Options</h4>
          {shuffledRightItems.map((rightItem) => {
            const isUsed = usedRightItemIds.has(rightItem.id);
            const leftIdOfUser = Object.entries(answers).find(([_, rightId]) => rightId === rightItem.id)?.[0];
            
            return (
              <div
                key={rightItem.id}
                className={`p-3 border rounded-lg transition-colors ${
                  isUsed ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Checkbox
                    id={`checkbox-${rightItem.id}`}
                    checked={isUsed}
                    onCheckedChange={(checked: boolean) => {
                      if (checked && leftIdOfUser) {
                        // Already selected, uncheck
                        handleCheckboxChange(parseInt(leftIdOfUser), rightItem.id, false);
                      } else if (checked && !isUsed) {
                        // Find first unanswered question
                        const unansweredQuestion = leftItems.find(item => !answers[item.id]);
                        if (unansweredQuestion) {
                          handleCheckboxChange(unansweredQuestion.id, rightItem.id, true);
                        }
                      }
                    }}
                    disabled={disabled || (isUsed && !leftIdOfUser)}
                  />
                  <label
                    htmlFor={`checkbox-${rightItem.id}`}
                    className={`text-sm cursor-pointer flex-1 ${
                      isUsed ? 'text-blue-700 font-medium' : 'text-gray-700'
                    }`}
                  >
                    {rightItem.text}
                  </label>
                  {isUsed && leftIdOfUser && (
                    <Badge variant="secondary" className="text-xs">
                      Q{leftIdOfUser}
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Match each item in Column A with the correct corresponding item from Column B</CardTitle>
          <div className="flex items-center gap-2">
            {showShuffleButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleShuffle}
                disabled={disabled}
              >
                <Shuffle className="h-4 w-4 mr-2" />
                Shuffle
              </Button>
            )}
            {showResetButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={disabled}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>
            )}
            <Button
              variant={isDropdownMode ? "default" : "outline"}
              size="sm"
              onClick={() => setIsDropdownMode(true)}
              disabled={disabled}
            >
              Dropdown
            </Button>
            <Button
              variant={!isDropdownMode ? "default" : "outline"}
              size="sm"
              onClick={() => setIsDropdownMode(false)}
              disabled={disabled}
            >
              Checkbox
            </Button>
          </div>
        </div>
        <div className="text-sm text-gray-600">
          {isDropdownMode 
            ? "Select the correct answer for each question from the dropdown menu."
            : "Check the box next to each option to match it with a question."
          }
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {isDropdownMode ? renderDropdownMode() : renderCheckboxMode()}

          {/* Progress indicator */}
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">
                Progress: {Object.keys(answers).length} / {leftItems.length} questions answered
              </span>
              <Badge variant={allQuestionsAnswered ? "default" : "secondary"}>
                {allQuestionsAnswered ? "Complete" : "In Progress"}
              </Badge>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(Object.keys(answers).length / leftItems.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Submit button */}
          <div className="flex justify-end">
            <Button
              onClick={handleSubmit}
              disabled={isSubmitDisabled}
              size="lg"
            >
              {allQuestionsAnswered ? "Submit Answers" : "Answer All Questions"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
