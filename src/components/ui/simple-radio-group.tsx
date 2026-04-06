"use client";

import React from "react";

interface SimpleRadioGroupProps {
  children: React.ReactNode;
  className?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}

export function SimpleRadioGroup({ children, className, value, onValueChange }: SimpleRadioGroupProps) {
  return (
    <div className={className}>
      {React.Children.map(children, (child, index) => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, {
            onClick: () => onValueChange?.(value || '')
          });
        }
        return child;
      })}
    </div>
  );
}
