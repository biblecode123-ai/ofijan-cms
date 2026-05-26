"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface DashboardSectionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

export function DashboardSection({ children, className, delay = 0 }: DashboardSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay * 0.1, duration: 0.5, ease: "easeOut" }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
