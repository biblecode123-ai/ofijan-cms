"use client";

import React, { useEffect, useState, useRef } from "react";
import "katex/dist/katex.min.css";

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
  const [mounted, setMounted] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const quillRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  const isUpdatingRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || editorRef.current?.dataset.quill) return;

    let cancelled = false;

    const initQuill = async () => {
      try {
        const Quill = (await import("quill")).default;
        await import("react-quill/dist/quill.snow.css");

        if (cancelled || !editorRef.current) return;

        const toolbarOptions = [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ script: "sub" }, { script: "super" }],
          ["link", "image"],
          ["clean"],
        ];

        const quill = new Quill(editorRef.current, {
          theme: "snow",
          modules: {
            toolbar: toolbarOptions,
            clipboard: { matchVisual: false },
            history: { delay: 2000, maxStack: 500, userOnly: true },
          },
          placeholder,
        });

        if (value) {
          quill.root.innerHTML = value;
        }

        editorRef.current.dataset.quill = "true";

        quill.on("text-change", () => {
          if (isUpdatingRef.current) return;
          const html = editorRef.current?.querySelector(".ql-editor")?.innerHTML || "";
          onChangeRef.current(html);
        });

        quillRef.current = quill;
      } catch (err) {
        console.error("Failed to load Quill editor:", err);
        if (!cancelled) setLoadError(true);
      }
    };

    initQuill();

    return () => {
      cancelled = true;
    };
  }, [mounted, placeholder]);

  useEffect(() => {
    if (!mounted || !quillRef.current || loadError) return;
    const editorEl = editorRef.current?.querySelector(".ql-editor");
    if (editorEl && editorEl.innerHTML !== value) {
      isUpdatingRef.current = true;
      quillRef.current.root.innerHTML = value || "";
      isUpdatingRef.current = false;
    }
  }, [value, mounted, loadError]);

  if (loadError) {
    return (
      <div className={className}>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-[300px] p-4 border border-slate-200 rounded-md resize-y font-sans focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
    );
  }

  if (!mounted) {
    return (
      <div className="h-[300px] w-full animate-pulse bg-slate-100 rounded-md flex items-center justify-center">
        <span className="text-slate-400">Loading editor...</span>
      </div>
    );
  }

  return (
    <div className={`rich-text-editor ${className}`}>
      <div ref={editorRef} className="h-[300px] mb-12 bg-white rounded-md overflow-hidden border border-slate-200" />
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
