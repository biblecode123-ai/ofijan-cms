"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface WeakTopicsTableProps {
  topics: Array<{ topicName: string; averageScore: number; failureRate: number; chapterName: string }>;
}

export function WeakTopicsTable({ topics }: WeakTopicsTableProps) {
  // Sort by highest failure rate
  const sortedTopics = [...topics].sort((a, b) => b.failureRate - a.failureRate);

  return (
    <Card className="col-span-1 lg:col-span-2">
      <CardHeader>
        <CardTitle>Weak Topics</CardTitle>
        <CardDescription>Specific topics with the highest failure rates.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Topic Name</TableHead>
                <TableHead>Chapter</TableHead>
                <TableHead className="text-right">Avg Score</TableHead>
                <TableHead className="text-right">Failure Rate</TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedTopics.map((topic, index) => (
                <TableRow key={index}>
                  <TableCell className="font-medium">{topic.topicName}</TableCell>
                  <TableCell className="text-slate-500">{topic.chapterName}</TableCell>
                  <TableCell className="text-right">{topic.averageScore}%</TableCell>
                  <TableCell className="text-right text-red-600 font-medium">{topic.failureRate}%</TableCell>
                  <TableCell className="text-center">
                    {topic.failureRate > 40 ? (
                      <Badge variant="destructive">Critical</Badge>
                    ) : topic.failureRate > 25 ? (
                      <Badge className="bg-orange-500 hover:bg-orange-600">Warning</Badge>
                    ) : (
                      <Badge className="bg-yellow-500 hover:bg-yellow-600">Needs Review</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {sortedTopics.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-slate-500 py-4">
                    No weak topics identified for this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
