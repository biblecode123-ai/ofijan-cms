"use client";

import "react-quill-new/dist/quill.snow.css";
import "katex/dist/katex.min.css";
import React, { useMemo, useState, useEffect } from "react";
import dynamic from "next/dynamic";

const ReactQuill = dynamic(
  async () => {
    const { default: RQ } = await import("react-quill-new");
    const { default: Katex } = await import("katex");
    // @ts-ignore
    window.katex = Katex;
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

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = "Write something amazing...",
  className = "",
}) => {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);
  const modules = useMemo(() => ({
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ["bold", "italic", "underline", "strike"],
      [{ list: "ordered" }, { list: "bullet" }],
      [{ script: "sub" }, { script: "super" }],
      ["link", "image", "formula"], // formula button added
      ["clean"],
    ],
    // Math support via Katex is handled by window.katex being set in the dynamic import
  }), []);

  const formats = [
    "header",
    "bold",
    "italic",
    "underline",
    "strike",
    "list",
    "bullet",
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
