"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  gradient?: string;
  delay?: number;
}

const MotionDiv = motion.div;

export function GlassCard({ children, className, gradient = "from-indigo-500 to-violet-500", delay = 0 }: GlassCardProps) {
  return (
    <MotionDiv
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay * 0.1, duration: 0.5, ease: "easeOut" }}
      className={cn(
        "relative overflow-hidden rounded-2xl bg-white/70 backdrop-blur-xl border border-white/20 shadow-lg shadow-slate-200/50 hover:shadow-xl hover:shadow-slate-300/40 transition-shadow duration-300",
        className
      )}
    >
      <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", gradient)} />
      {children}
    </MotionDiv>
  );
}
