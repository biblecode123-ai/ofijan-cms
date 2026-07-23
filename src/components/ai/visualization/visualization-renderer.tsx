"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  GitBranch,
  GitMerge,
  Network,
  BarChart3,
  Table2,
  Calculator,
  Brain,
  Dna,
  Zap,
  ArrowRight,
  ChevronRight,
  Lightbulb,
  Target,
  Sparkles,
} from "lucide-react";
import type { VisualizationData } from "./types";

interface VisualizationRendererProps {
  data: VisualizationData;
  className?: string;
}

export function VisualizationRenderer({ data, className }: VisualizationRendererProps) {
  if (!data || data.visualization_type === "text_only") {
    return null;
  }

  const typeIcon = getTypeIcon(data.visualization_type);

  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white overflow-hidden", className)}>
      <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
        <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
          {typeIcon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">{data.concept}</p>
          <p className="text-[10px] text-slate-400 truncate">{data.learning_objective}</p>
        </div>
        <Badge variant="secondary" className="text-[9px] shrink-0 capitalize">
          {data.visualization_type?.replace(/_/g, " ")}
        </Badge>
      </div>

      <div className="p-4">
        <VisualizationContent data={data} />
      </div>

      {(data.student_focus?.length > 0 || data.keywords?.length > 0) && (
        <div className="px-4 pb-4 space-y-2">
          {data.student_focus?.length > 0 && (
            <div className="flex items-start gap-2">
              <Target className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Focus Areas</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {data.student_focus.map((focus, i) => (
                    <Badge key={i} variant="outline" className="text-[10px] font-normal">
                      {focus}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          {data.keywords?.length > 0 && (
            <div className="flex items-start gap-2">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Keywords</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {data.keywords.map((kw, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px] font-normal bg-slate-50">
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function VisualizationContent({ data }: { data: VisualizationData }) {
  const vData = data.visualization_data || {};

  switch (data.visualization_type) {
    case "cycle":
      return <CycleVisualization steps={vData.steps || []} />;
    case "flowchart":
    case "process":
      return <FlowchartVisualization steps={vData.steps || []} />;
    case "comparison":
      return <ComparisonVisualization data={vData} />;
    case "concept_map":
    case "mind_map":
      return <ConceptMapVisualization data={vData} />;
    case "hierarchy":
    case "tree":
      return <TreeVisualization data={vData} />;
    case "graph":
    case "chart":
      return <GraphVisualization data={vData} />;
    case "table":
      return <TableVisualization data={vData} />;
    case "mathematical_steps":
      return <MathStepsVisualization data={vData} />;
    case "anatomy_diagram":
    case "scientific_diagram":
      return <DiagramVisualization data={vData} />;
    case "electric_circuit":
      return <CircuitVisualization data={vData} />;
    case "chemical_reaction":
      return <ChemicalReactionVisualization data={vData} />;
    case "network":
      return <NetworkVisualization data={vData} />;
    default:
      return <GenericVisualization data={data} />;
  }
}

function CycleVisualization({ steps }: { steps: string[] }) {
  if (steps.length === 0) return null;

  return (
    <div className="relative flex flex-col items-center gap-1">
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          <div className="flex items-center gap-3 w-full max-w-xs">
            <div className={cn(
              "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
              i === 0 ? "bg-primary text-white" : "bg-slate-100 text-slate-600"
            )}>
              {i + 1}
            </div>
            <div className="flex-1 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-xs font-medium text-slate-700">{step}</p>
            </div>
          </div>
          {i < steps.length - 1 && (
            <div className="flex flex-col items-center my-0.5">
              <ChevronRight className="h-4 w-4 text-slate-300 rotate-90" />
            </div>
          )}
        </React.Fragment>
      ))}
      {steps.length > 2 && (
        <div className="mt-1 text-[10px] text-slate-400 flex items-center gap-1">
          <GitBranch className="h-3 w-3" />
          Cyclic process
        </div>
      )}
    </div>
  );
}

function FlowchartVisualization({ steps }: { steps: string[] }) {
  if (steps.length === 0) return null;

  return (
    <div className="flex flex-col items-center gap-1">
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          <div className={cn(
            "px-4 py-2 rounded-lg border text-xs font-medium text-center max-w-xs w-full",
            i === 0 ? "bg-primary/10 border-primary/20 text-primary" :
            i === steps.length - 1 ? "bg-emerald-50 border-emerald-200 text-emerald-700" :
            "bg-slate-50 border-slate-200 text-slate-700"
          )}>
            {step}
          </div>
          {i < steps.length - 1 && (
            <ArrowRight className="h-4 w-4 text-slate-300 rotate-90" />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function ComparisonVisualization({ data }: { data: Record<string, any> }) {
  const items = data.items || [];
  const points = data.comparison_points || [];

  if (items.length === 0) return null;

  const allAttributes: string[] = [...new Set(items.flatMap((item: any) => Object.keys(item.attributes || {})))] as string[];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="text-left py-2 px-3 font-semibold text-slate-600">Feature</th>
            {items.map((item: any, i: number) => (
              <th key={i} className="text-left py-2 px-3 font-semibold text-slate-600">{item.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {allAttributes.map((attr, i) => (
            <tr key={i} className="border-b border-slate-50">
              <td className="py-2 px-3 text-slate-500 capitalize">{attr.replace(/_/g, " ")}</td>
              {items.map((item: any, j: number) => (
                <td key={j} className="py-2 px-3 text-slate-700">
                  {item.attributes?.[attr] || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConceptMapVisualization({ data }: { data: Record<string, any> }) {
  const nodes = data.nodes || [];
  const connections = data.connections || [];

  if (nodes.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 justify-center">
        {nodes.map((node: any) => (
          <div
            key={node.id}
            className={cn(
              "px-3 py-1.5 rounded-lg border text-xs font-medium",
              node.type === "central"
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-slate-50 border-slate-200 text-slate-700"
            )}
          >
            {node.label}
          </div>
        ))}
      </div>
      {connections.length > 0 && (
        <div className="space-y-1">
          {connections.map((conn: any, i: number) => (
            <div key={i} className="flex items-center gap-2 text-[10px] text-slate-500 justify-center">
              <span className="font-medium text-slate-700">{nodes.find((n: any) => n.id === conn.from)?.label}</span>
              <ArrowRight className="h-3 w-3" />
              <span className="text-slate-400 italic">{conn.label || "relates to"}</span>
              <ArrowRight className="h-3 w-3" />
              <span className="font-medium text-slate-700">{nodes.find((n: any) => n.id === conn.to)?.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TreeVisualization({ data }: { data: Record<string, any> }) {
  const nodes = data.nodes || [];
  const edges = data.edges || [];

  if (nodes.length === 0) return null;

  const levels: Record<number, any[]> = nodes.reduce((acc: Record<number, any[]>, node: any) => {
    const level = node.level || 0;
    if (!acc[level]) acc[level] = [];
    acc[level].push(node);
    return acc;
  }, {});

  return (
    <div className="space-y-2">
      {Object.entries(levels).map(([level, levelNodes]) => (
        <div key={level} className="flex flex-wrap gap-2 justify-center">
          {levelNodes.map((node: any) => (
            <div
              key={node.id}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium",
                Number(level) === 0
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-slate-50 border-slate-200 text-slate-700"
              )}
            >
              {node.label}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function GraphVisualization({ data }: { data: Record<string, any> }) {
  const points = data.data_points || [];
  const chartType = data.chart_type || "bar";
  const maxVal = Math.max(...points.map((p: any) => p.value || 0), 1);

  if (points.length === 0) return null;

  if (chartType === "pie") {
    return (
      <div className="flex flex-wrap gap-3 justify-center">
        {points.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2">
            <div
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
            />
            <span className="text-xs text-slate-700">{p.label}: <strong>{p.value}</strong></span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {points.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500 w-20 text-right truncate">{p.label}</span>
          <div className="flex-1 bg-slate-100 rounded-full h-4 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${((p.value || 0) / maxVal) * 100}%`,
                backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
              }}
            />
          </div>
          <span className="text-[10px] font-semibold text-slate-700 w-8">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

const PIE_COLORS = [
  "#6366f1", "#8b5cf6", "#a855f7", "#d946ef",
  "#ec4899", "#f43f5e", "#f97316", "#eab308",
];

function TableVisualization({ data }: { data: Record<string, any> }) {
  const headers = data.headers || [];
  const rows = data.rows || [];

  if (headers.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200">
            {headers.map((h: string, i: number) => (
              <th key={i} className="text-left py-2 px-3 font-semibold text-slate-600">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row: string[], i: number) => (
            <tr key={i} className="border-b border-slate-50">
              {row.map((cell: string, j: number) => (
                <td key={j} className="py-2 px-3 text-slate-700">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MathStepsVisualization({ data }: { data: Record<string, any> }) {
  const steps = data.steps || [];

  if (steps.length === 0) return null;

  return (
    <div className="space-y-2">
      {steps.map((s: any, i: number) => (
        <div key={i} className="flex items-start gap-3">
          <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary shrink-0 mt-0.5">
            {s.step || i + 1}
          </div>
          <div className="flex-1 space-y-1">
            <p className="text-xs text-slate-600">{s.description}</p>
            {s.expression && (
              <code className="block px-2 py-1 bg-slate-50 rounded text-[11px] text-slate-800 font-mono">
                {s.expression}
              </code>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function DiagramVisualization({ data }: { data: Record<string, any> }) {
  const parts = data.parts || [];

  if (parts.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {parts.map((part: any) => (
          <div key={part.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-2">
              <div className="h-5 w-5 rounded bg-primary/10 flex items-center justify-center">
                <Brain className="h-3 w-3 text-primary" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-700">{part.label}</p>
                {part.description && (
                  <p className="text-[10px] text-slate-500">{part.description}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CircuitVisualization({ data }: { data: Record<string, any> }) {
  const components = data.components || [];
  const connections = data.connections || [];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {components.map((comp: any, i: number) => (
          <div key={i} className="flex items-center gap-1.5 px-2 py-1 rounded bg-slate-50 border border-slate-200">
            <Zap className="h-3 w-3 text-amber-500" />
            <span className="text-[10px] font-medium text-slate-700">{comp.label}</span>
            {comp.value && <span className="text-[10px] text-slate-400">{comp.value}</span>}
          </div>
        ))}
      </div>
      {connections.length > 0 && (
        <div className="space-y-1">
          {connections.map((conn: any, i: number) => (
            <div key={i} className="flex items-center gap-1 text-[10px] text-slate-500 justify-center">
              <span className="font-medium">{conn.from}</span>
              <ArrowRight className="h-3 w-3" />
              <span className="font-medium">{conn.to}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ChemicalReactionVisualization({ data }: { data: Record<string, any> }) {
  const reactants = data.reactants || [];
  const products = data.products || [];

  return (
    <div className="space-y-3">
      {data.balanced && (
        <div className="text-center px-4 py-2 bg-slate-50 rounded-lg">
          <p className="text-xs font-mono font-semibold text-slate-800">{data.balanced}</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Reactants</p>
          <div className="flex flex-wrap gap-1">
            {reactants.map((r: string, i: number) => (
              <Badge key={i} variant="outline" className="text-[10px]">{r}</Badge>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Products</p>
          <div className="flex flex-wrap gap-1">
            {products.map((p: string, i: number) => (
              <Badge key={i} variant="secondary" className="text-[10px]">{p}</Badge>
            ))}
          </div>
        </div>
      </div>
      {data.conditions && (
        <p className="text-[10px] text-slate-500 text-center">Conditions: <span className="font-medium">{data.conditions}</span></p>
      )}
    </div>
  );
}

function NetworkVisualization({ data }: { data: Record<string, any> }) {
  const nodes = data.nodes || [];
  const edges = data.edges || [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 justify-center">
        {nodes.map((node: any) => (
          <div key={node.id} className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
            {node.label}
          </div>
        ))}
      </div>
      <div className="space-y-1">
        {edges.map((edge: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-[10px] text-slate-500 justify-center">
            <span className="font-medium">{nodes.find((n: any) => n.id === edge.from)?.label || edge.from}</span>
            <ArrowRight className="h-3 w-3" />
            <span className="font-medium">{nodes.find((n: any) => n.id === edge.to)?.label || edge.to}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GenericVisualization({ data }: { data: VisualizationData }) {
  return (
    <div className="text-center py-4">
      <Sparkles className="h-8 w-8 text-primary/30 mx-auto mb-2" />
      <p className="text-xs text-slate-500">{data.concept}</p>
      {data.learning_objective && (
        <p className="text-[10px] text-slate-400 mt-1">{data.learning_objective}</p>
      )}
    </div>
  );
}

function getTypeIcon(type: string) {
  switch (type) {
    case "cycle":
      return <GitMerge className="h-3.5 w-3.5 text-primary" />;
    case "flowchart":
    case "process":
      return <GitBranch className="h-3.5 w-3.5 text-primary" />;
    case "concept_map":
    case "mind_map":
      return <Network className="h-3.5 w-3.5 text-primary" />;
    case "graph":
    case "chart":
      return <BarChart3 className="h-3.5 w-3.5 text-primary" />;
    case "table":
      return <Table2 className="h-3.5 w-3.5 text-primary" />;
    case "mathematical_steps":
      return <Calculator className="h-3.5 w-3.5 text-primary" />;
    case "anatomy_diagram":
    case "scientific_diagram":
      return <Brain className="h-3.5 w-3.5 text-primary" />;
    case "chemical_reaction":
    case "chemical_structure":
      return <Dna className="h-3.5 w-3.5 text-primary" />;
    case "electric_circuit":
      return <Zap className="h-3.5 w-3.5 text-primary" />;
    default:
      return <Sparkles className="h-3.5 w-3.5 text-primary" />;
  }
}
