"use client";

import React from "react";
import { BookOpen, GraduationCap, FileText, Layers, Hash } from "lucide-react";

interface TreeNode {
  label: string;
  icon: React.ReactNode;
  iconBg: string;
  active: boolean;
}

interface CurriculumTreeProps {
  department?: string;
  course?: string;
  chapter?: string;
  topic?: string;
  subtopic?: string;
  level: string;
}

export function CurriculumTree({
  department,
  course,
  chapter,
  topic,
  subtopic,
  level,
}: CurriculumTreeProps) {
  const nodes: TreeNode[] = [
    {
      label: department || "Department",
      icon: <GraduationCap className="w-4 h-4" />,
      iconBg: "sn-tree-icon--dept",
      active: !!department,
    },
    {
      label: course || "Course",
      icon: <BookOpen className="w-4 h-4" />,
      iconBg: "sn-tree-icon--course",
      active: !!course,
    },
  ];

  if (level === "chapter" || level === "topic" || level === "sub_topic") {
    nodes.push({
      label: chapter || "Chapter",
      icon: <FileText className="w-4 h-4" />,
      iconBg: "sn-tree-icon--chapter",
      active: !!chapter,
    });
  }

  if (level === "topic" || level === "sub_topic") {
    nodes.push({
      label: topic || "Topic",
      icon: <Layers className="w-4 h-4" />,
      iconBg: "sn-tree-icon--topic",
      active: !!topic,
    });
  }

  if (level === "sub_topic") {
    nodes.push({
      label: subtopic || "Sub Topic",
      icon: <Hash className="w-4 h-4" />,
      iconBg: "sn-tree-icon--subtopic",
      active: !!subtopic,
    });
  }

  const activeCount = nodes.filter((n) => n.active).length;

  return (
    <div className="sn-card p-5">
      <div className="flex items-center justify-between mb-4">
        <span className="sn-section-label">Curriculum Path</span>
        {activeCount > 0 && (
          <span className="text-xs text-slate-400 font-mono">
            {activeCount}/{nodes.length}
          </span>
        )}
      </div>
      <div className="sn-tree">
        {nodes.map((node, i) => (
          <div
            key={i}
            className={`sn-tree-node sn-tree-node-animate ${
              node.active ? "sn-tree-node--active" : "sn-tree-node--empty"
            }`}
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <div className={`sn-tree-icon ${node.iconBg}`}>{node.icon}</div>
            <span className={node.active ? "text-slate-800" : "text-slate-400"}>
              {node.label}
            </span>
            {node.active && (
              <span className="ml-auto text-xs text-emerald-600 font-medium">
                ✓
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
