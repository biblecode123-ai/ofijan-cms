"use client";

export interface ImportConfig {
  department: string;
  course: string;
  chapter: string;
  topic: string;
  subtopic: string;
  question_type: string;
  language: string;
  import_mode: "extract" | "generate";
  difficulty_strategy: string;
  bloom_strategy: string;
  ai_model: string;
  generate_explanation: boolean;
  generate_missing_options: boolean;
  generate_tags: boolean;
  enable_translation: boolean;
  duplicate_handling: string;
  chunk_size: number;
  maximum_retry: number;
}

export interface AIMetrics {
  questions_found: number;
  questions_generated: number;
  duplicates: number;
  warnings: number;
  errors: number;
  skipped_questions: number;
  avg_response_time: number;
  ai_cost: number;
  tokens_used: number;
}

export interface ActivityEvent {
  id: string;
  timestamp: Date;
  message: string;
  status: "pending" | "processing" | "completed" | "error";
}

export interface ChunkInfo {
  id: string | number;
  number: number;
  status: "waiting" | "processing" | "completed" | "error";
  text?: string;
  ai_json?: string;
  validation_result?: string;
  questions?: ExtractedQuestion[];
}

export interface ExtractedQuestion {
  id: string;
  question_text: string;
  options: { label: string; text: string; is_correct: boolean }[];
  correct_answer: string;
  explanation: string;
  reference: string;
  difficulty: string;
  bloom: string;
  language: string;
  tags: string[];
  estimated_time: number;
  marks: number;
  topic: string;
  chapter: string;
  course: string;
  department: string;
  source_page: number;
  ai_confidence: number;
  question_type: string;
  is_duplicate: boolean;
  validation_warnings: string[];
}

export interface ValidationWarning {
  type: string;
  message: string;
  severity: "low" | "medium" | "high";
  field?: string;
  auto_fix?: boolean;
}

export interface ImportSummaryData {
  questions_found: number;
  questions_imported: number;
  duplicates: number;
  failed: number;
  warnings: number;
  processing_time: number;
  chunks: number;
  pages: number;
  ai_cost: number;
  chapters_distribution: { name: string; count: number }[];
  difficulty_distribution: { name: string; count: number }[];
  question_types: { name: string; count: number }[];
  bloom_levels: { name: string; count: number }[];
}

export const DEFAULT_IMPORT_CONFIG: ImportConfig = {
  department: "",
  course: "",
  chapter: "",
  topic: "",
  subtopic: "",
  question_type: "multiple_choice",
  language: "english",
  import_mode: "extract",
  difficulty_strategy: "auto",
  bloom_strategy: "auto",
  ai_model: "gpt-4",
  generate_explanation: true,
  generate_missing_options: true,
  generate_tags: true,
  enable_translation: false,
  duplicate_handling: "skip",
  chunk_size: 2000,
  maximum_retry: 3,
};
