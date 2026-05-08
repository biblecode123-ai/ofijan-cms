// @ts-nocheck
"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const LoadingChart = () => (
  <div className="h-full flex items-center justify-center">
    <Skeleton className="h-64 w-full" />
  </div>
);

export const AreaChart = dynamic(
  () => import("recharts").then((mod) => mod.AreaChart),
  { ssr: false, loading: LoadingChart }
);

export const BarChart = dynamic(
  () => import("recharts").then((mod) => mod.BarChart),
  { ssr: false, loading: LoadingChart }
);

export const PieChart = dynamic(
  () => import("recharts").then((mod) => mod.PieChart),
  { ssr: false, loading: LoadingChart }
);

export const LineChart = dynamic(
  () => import("recharts").then((mod) => mod.LineChart),
  { ssr: false, loading: LoadingChart }
);

export const Area = dynamic(
  () => import("recharts").then((mod) => mod.Area),
  { ssr: false }
);

export const Bar = dynamic(
  () => import("recharts").then((mod) => mod.Bar),
  { ssr: false }
);

export const Pie = dynamic(
  () => import("recharts").then((mod) => mod.Pie),
  { ssr: false }
);

export const Line = dynamic(
  () => import("recharts").then((mod) => mod.Line),
  { ssr: false }
);

export const XAxis = dynamic(
  () => import("recharts").then((mod) => mod.XAxis),
  { ssr: false }
);

export const YAxis = dynamic(
  () => import("recharts").then((mod) => mod.YAxis),
  { ssr: false }
);

export const CartesianGrid = dynamic(
  () => import("recharts").then((mod) => mod.CartesianGrid),
  { ssr: false }
);

export const Tooltip = dynamic(
  () => import("recharts").then((mod) => mod.Tooltip),
  { ssr: false }
);

export const ResponsiveContainer = dynamic(
  () => import("recharts").then((mod) => mod.ResponsiveContainer),
  { ssr: false }
);

export const Legend = dynamic(
  () => import("recharts").then((mod) => mod.Legend),
  { ssr: false }
);

export const Cell = dynamic(
  () => import("recharts").then((mod) => mod.Cell),
  { ssr: false }
);

export const ComposedChart = dynamic(
  () => import("recharts").then((mod) => mod.ComposedChart),
  { ssr: false, loading: LoadingChart }
);

export const ScatterChart = dynamic(
  () => import("recharts").then((mod) => mod.ScatterChart),
  { ssr: false, loading: LoadingChart }
);

export const Scatter = dynamic(
  () => import("recharts").then((mod) => mod.Scatter),
  { ssr: false }
);

export const ZAxis = dynamic(
  () => import("recharts").then((mod) => mod.ZAxis),
  { ssr: false }
);

export const ReferenceLine = dynamic(
  () => import("recharts").then((mod) => mod.ReferenceLine),
  { ssr: false }
);

export const RadarChart = dynamic(
  () => import("recharts").then((mod) => mod.RadarChart),
  { ssr: false, loading: LoadingChart }
);

export const Radar = dynamic(
  () => import("recharts").then((mod) => mod.Radar),
  { ssr: false }
);

export const PolarGrid = dynamic(
  () => import("recharts").then((mod) => mod.PolarGrid),
  { ssr: false }
);

export const PolarAngleAxis = dynamic(
  () => import("recharts").then((mod) => mod.PolarAngleAxis),
  { ssr: false }
);

export const PolarRadiusAxis = dynamic(
  () => import("recharts").then((mod) => mod.PolarRadiusAxis),
  { ssr: false }
);

export default {
  AreaChart,
  BarChart,
  PieChart,
  LineChart,
  RadarChart,
  ComposedChart,
  ScatterChart,
  Area,
  Bar,
  Pie,
  Line,
  Radar,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
  ReferenceLine,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
};
