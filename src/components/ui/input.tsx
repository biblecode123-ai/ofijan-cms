import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.memo(
  React.forwardRef<HTMLInputElement, InputProps>(
    ({ className, type, ...props }, ref) => {
      return (
        <input
          type={type}
          className={cn(
            "flex h-10 w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm text-[#1B1A22] ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#9A99A3] transition-colors hover:border-[#BFC2B7] focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          ref={ref}
          {...props}
        />
      );
    }
  )
);
Input.displayName = "Input";

export { Input };
