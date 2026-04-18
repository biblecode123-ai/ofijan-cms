import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Shuffle, RotateCcw, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface MatchingItem {
  id: number;
  text: string;
}

interface MatchingPair {
  left_item: string;
  right_item: string;
}

interface MatchingQuestionBackendProps {
  leftItems: MatchingItem[];
  rightItems: MatchingItem[];
  onSubmit: (matchingPairs: MatchingPair[]) => void;
  onReset?: () => void;
  disabled?: boolean;
  showResetButton?: boolean;
  showShuffleButton?: boolean;
}

export default function MatchingQuestionBackend({
  leftItems,
  rightItems,
  onSubmit,
  onReset,
  disabled = false,
  showResetButton = true,
  showShuffleButton = true,
}: MatchingQuestionBackendProps) {
  const [matchingPairs, setMatchingPairs] = useState<MatchingPair[]>([]);
  const [shuffledRightItems, setShuffledRightItems] = useState<MatchingItem[]>(rightItems);
  const [newLeftItem, setNewLeftItem] = useState('');
  const [newRightItem, setNewRightItem] = useState('');

  // Shuffle right items on mount and when rightItems change
  useEffect(() => {
    const shuffled = [...rightItems].sort(() => Math.random() - 0.5);
    setShuffledRightItems(shuffled);
  }, [rightItems]);

  // Initialize matching pairs from props if provided
  useEffect(() => {
    if (leftItems.length > 0 && rightItems.length > 0) {
      const initialPairs = leftItems.slice(0, Math.min(leftItems.length, rightItems.length)).map((left, index) => ({
        left_item: left.text,
        right_item: rightItems[index]?.text || ''
      }));
      setMatchingPairs(initialPairs);
    }
  }, [leftItems, rightItems]);

  // Handle adding a new matching pair
  const addMatchingPair = () => {
    if (newLeftItem.trim() && newRightItem.trim()) {
      setMatchingPairs([...matchingPairs, {
        left_item: newLeftItem.trim(),
        right_item: newRightItem.trim()
      }]);
      setNewLeftItem('');
      setNewRightItem('');
    }
  };

  // Handle removing a matching pair
  const removeMatchingPair = (index: number) => {
    setMatchingPairs(matchingPairs.filter((_, i) => i !== index));
  };

  // Handle updating a matching pair
  const updateMatchingPair = (index: number, field: 'left_item' | 'right_item', value: string) => {
    const updatedPairs = [...matchingPairs];
    updatedPairs[index] = {
      ...updatedPairs[index],
      [field]: value
    };
    setMatchingPairs(updatedPairs);
  };

  // Handle shuffle
  const shuffleRightItems = () => {
    const shuffled = [...shuffledRightItems].sort(() => Math.random() - 0.5);
    setShuffledRightItems(shuffled);
    
    // Update matching pairs with shuffled right items
    const updatedPairs = matchingPairs.map((pair, index) => ({
      ...pair,
      right_item: shuffled[index]?.text || pair.right_item
    }));
    setMatchingPairs(updatedPairs);
  };

  // Handle reset
  const handleReset = () => {
    setMatchingPairs([]);
    setNewLeftItem('');
    setNewRightItem('');
    if (onReset) onReset();
  };

  // Check if all pairs are complete
  const allPairsComplete = matchingPairs.length > 0 && matchingPairs.every(pair => 
    pair.left_item.trim() && pair.right_item.trim()
  );

  // Check if submission should be disabled
  const isSubmitDisabled = disabled || !allPairsComplete;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Matching Question (Backend Format)</span>
          <div className="flex items-center gap-2">
            {showShuffleButton && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={shuffleRightItems}
                disabled={disabled}
                className="border-purple-200 text-purple-700 hover:bg-purple-50"
              >
                <Shuffle className="h-4 w-4 mr-2" />
                Shuffle
              </Button>
            )}
            {showResetButton && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={disabled}
                className="border-orange-200 text-orange-700 hover:bg-orange-50"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Instructions */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Backend Format:</strong> Create matching pairs using the structure the backend expects.
            Each pair consists of a left item and its corresponding right item.
          </p>
        </div>

        {/* Add New Pair Section */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Add New Matching Pair</h3>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Left item (e.g., Apple)"
                value={newLeftItem}
                onChange={(e) => setNewLeftItem(e.target.value)}
                className="w-full p-2 border rounded-lg"
                disabled={disabled}
              />
            </div>
            <div className="flex-1">
              <input
                type="text"
                placeholder="Right item (e.g., Fruit)"
                value={newRightItem}
                onChange={(e) => setNewRightItem(e.target.value)}
                className="w-full p-2 border rounded-lg"
                disabled={disabled}
              />
            </div>
            <Button
              type="button"
              onClick={addMatchingPair}
              disabled={disabled || !newLeftItem.trim() || !newRightItem.trim()}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Pair
            </Button>
          </div>
        </div>

        {/* Existing Matching Pairs */}
        {matchingPairs.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Matching Pairs ({matchingPairs.length})</h3>
            <div className="space-y-2">
              {matchingPairs.map((pair, index) => (
                <div key={index} className="flex items-center gap-4 p-3 border rounded-lg bg-gray-50">
                  <Badge variant="outline" className="text-xs">
                    {index + 1}
                  </Badge>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={pair.left_item}
                      onChange={(e) => updateMatchingPair(index, 'left_item', e.target.value)}
                      className="w-full p-2 border rounded bg-white"
                      placeholder="Left item"
                      disabled={disabled}
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={pair.right_item}
                      onChange={(e) => updateMatchingPair(index, 'right_item', e.target.value)}
                      className="w-full p-2 border rounded bg-white"
                      placeholder="Right item"
                      disabled={disabled}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeMatchingPair(index)}
                    disabled={disabled}
                    className="border-red-200 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Preview of Backend Payload */}
        {matchingPairs.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Backend Payload Preview</h3>
            <div className="p-4 bg-gray-900 text-green-400 rounded-lg overflow-x-auto">
              <pre>{JSON.stringify({
                question_text: "Match the following items",
                question_type: "matching",
                matching_pairs: matchingPairs
              }, null, 2)}</pre>
            </div>
          </div>
        )}

        {/* Progress Indicator */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-blue-800">
              Progress: {matchingPairs.filter(pair => pair.left_item && pair.right_item).length} / {matchingPairs.length} pairs complete
            </span>
            <Badge variant={allPairsComplete ? "default" : "secondary"}>
              {allPairsComplete ? "Complete" : "Incomplete"}
            </Badge>
          </div>
          <div className="w-full bg-blue-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(matchingPairs.filter(pair => pair.left_item && pair.right_item).length / Math.max(matchingPairs.length, 1)) * 100}%` }}
            />
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-center">
          <Button
            type="button"
            onClick={() => onSubmit(matchingPairs)}
            disabled={isSubmitDisabled}
            className="bg-green-600 hover:bg-green-700 px-8"
          >
            Submit Matching Pairs
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
