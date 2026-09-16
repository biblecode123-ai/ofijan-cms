"use client";

import { useState, useEffect } from "react";

/**
 * Hook to detect text selection.
 * Lives in its own file so importing it (e.g. from the CMS layout) does NOT pull in
 * the whole ai-text-toolbar module (Button/Card/ai-service/chat stack).
 */
export function useTextSelection() {
  const [selection, setSelection] = useState<{
    text: string;
    position: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (sel && sel.toString().trim().length > 0) {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        setSelection({
          text: sel.toString().trim(),
          position: {
            x: rect.left + window.scrollX,
            y: rect.bottom + window.scrollY + 5,
          },
        });
      } else {
        setSelection(null);
      }
    };

    document.addEventListener("mouseup", handleSelectionChange);
    document.addEventListener("keyup", handleSelectionChange);

    return () => {
      document.removeEventListener("mouseup", handleSelectionChange);
      document.removeEventListener("keyup", handleSelectionChange);
    };
  }, []);

  return selection;
}
