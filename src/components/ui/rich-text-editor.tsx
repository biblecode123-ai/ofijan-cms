"use client";

import React, { useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { MathExtension } from "./extensions/math-extension";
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
  const editor = useEditor({
    extensions: [StarterKit, MathExtension],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  if (!editor) {
    return null;
  }

  return (
    <div className={`rich-text-editor ${className}`}>
      <div className="border border-slate-200 rounded-t-md p-2 bg-slate-50 flex gap-2">
        <button onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()}>I</button>
        <button
          onClick={() => editor.chain().focus().insertContent({ type: 'math', attrs: { latex: '\\frac{a}{b}' } }).run()}
          className="bg-blue-100 p-1 rounded"
        >
          Σ Math
        </button>
      </div>
      <EditorContent editor={editor} className="border border-t-0 p-2 min-h-[300px]" />
    </div>
  );
};
