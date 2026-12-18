import * as React from "react"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.memo(React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={
          (className ?? "") +
          " flex min-h-[80px] w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm text-[#1B1A22] ring-offset-white placeholder:text-[#9A99A3] transition-colors hover:border-[#BFC2B7] focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        }
        ref={ref}
        {...props}
      />
    )
  }
))
Textarea.displayName = "Textarea"

export { Textarea }
