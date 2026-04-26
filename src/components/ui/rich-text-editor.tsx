"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import "katex/dist/katex.min.css";

// Dynamically import ReactQuill with katex preloaded
const ReactQuill = dynamic(
  async () => {
    // Load katex first and attach to window for Quill formula support
    const katex = await import("katex");
    // @ts-ignore - katex attaches to window for Quill
    window.katex = katex.default || katex;
    // Then load ReactQuill
    const { default: RQ } = await import("react-quill");
    return RQ;
  },
  {
    ssr: false,
    loading: () => (
      <div className="h-[300px] w-full animate-pulse bg-slate-100 rounded-md flex items-center justify-center">
        <span className="text-slate-400">Loading editor...</span>
      </div>
    )
  }
);

// Import Quill styles (works with client-side bundle)
import "react-quill/dist/quill.snow.css";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const RichTextEditor = ({
  value,
  onChange,
  placeholder = "Write something amazing...",
  className = "",
}: RichTextEditorProps) => {
  const modules = useMemo(() => ({
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ["bold", "italic", "underline", "strike"],
      [{ list: "ordered" }, { list: "bullet" }],
      [{ script: "sub" }, { script: "super" }],
      ["link", "image", "formula"],
      ["clean"],
    ],
    clipboard: {
      // Enable paste from Word/Excel with basic formatting
      matchVisual: false,
    },
    history: {
      delay: 2000,
      maxStack: 500,
      userOnly: true
    }
  }), []);

  const formats = [
    "header",
    "bold",
    "italic",
    "underline",
    "strike",
    "list",      // covers both ordered and bullet lists
    "script",
    "link",
    "image",
    "formula",
  ];

  return (
    <div className={`rich-text-editor ${className}`}>
      <ReactQuill
        theme="snow"
        value={value}
        onChange={onChange}
        modules={modules}
        formats={formats}
        placeholder={placeholder}
        className="h-[300px] mb-12 bg-white rounded-md overflow-hidden border border-slate-200"
      />
      <style jsx global>{`
        .ql-container {
          font-family: inherit;
          font-size: 1rem;
        }
        .ql-editor {
          min-height: 250px;
        }
        .ql-toolbar.ql-snow {
          border-top-left-radius: 6px;
          border-top-right-radius: 6px;
          background-color: #f8fafc;
          border-color: #e2e8f0;
        }
        .ql-container.ql-snow {
          border-bottom-left-radius: 6px;
          border-bottom-right-radius: 6px;
          border-color: #e2e8f0;
        }
      `}</style>
    </div>
  );
};
