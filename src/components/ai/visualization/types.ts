"use client";

export interface VisualizationData {
  concept: string;
  learning_objective: string;
  visualization_type: string;
  requires_image: boolean;
  image_prompt: string | null;
  visualization_data: Record<string, any>;
  student_focus: string[];
  keywords: string[];
  difficulty: string;
  confidence: number;
}

export interface QuestionVisualization {
  id: number;
  visualization_type: string | null;
  visualization_data: Record<string, any> | null;
  visualization_image_prompt: string | null;
  visualization_generated: boolean;
}

export interface CycleStep {
  steps: string[];
}

export interface ComparisonData {
  items: { name: string; attributes: Record<string, string> }[];
  comparison_points: string[];
}

export interface ConceptMapData {
  nodes: { id: string; label: string; type?: string }[];
  connections: { from: string; to: string; label?: string }[];
}

export interface TreeData {
  nodes: { id: string; label: string; level?: number }[];
  edges: { from: string; to: string }[];
}

export interface GraphData {
  data_points: { label: string; value: number }[];
  chart_type: "bar" | "line" | "pie";
}

export interface TableData {
  headers: string[];
  rows: string[][];
}

export interface MathSteps {
  steps: { step: number; description: string; expression: string }[];
}

export interface AnatomyData {
  parts: { id: string; label: string; position: string; description: string }[];
}

export interface CircuitData {
  components: { type: string; label: string; value: string }[];
  connections: { from: string; to: string }[];
}

export interface ChemicalReactionData {
  reactants: string[];
  products: string[];
  conditions: string;
  balanced: string;
}
