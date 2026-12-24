"use client";

import React, { useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";

interface RichContentEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
  allowBlank?: boolean;
}

/** WYSIWYG authoring for passages, instructions and rich question stems. */
export function RichContentEditor({
  value,
  onChange,
  placeholder = "Write the content…",
  minHeight = 150,
  disabled = false,
  allowBlank = false,
}: RichContentEditorProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [showImageInput, setShowImageInput] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit,
      Image.configure({ allowBase64: false, inline: false }),
      Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none min-h-full px-3 py-2 outline-none",
        "data-placeholder": placeholder,
        "aria-label": placeholder,
      },
    },
    onUpdate: ({ editor: active }) => onChange(active.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if ((value || "") !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  const addImage = (event: React.FormEvent) => {
    event.preventDefault();
    const src = imageUrl.trim();
    if (!editor || !/^https?:\/\//i.test(src)) return;
    editor.chain().focus().setImage({ src, alt: "Illustration" }).run();
    setImageUrl("");
    setShowImageInput(false);
  };

  const action = (label: string, run: () => void, active = false) => (
    <button
      key={label}
      type="button"
      disabled={!editor || disabled}
      onClick={run}
      aria-pressed={active}
      className={`rounded border px-2 py-1 text-xs font-medium disabled:opacity-40 ${active ? "border-[#594fb6] bg-[#594fb6]/10 text-[#594fb6]" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 p-2" role="toolbar" aria-label="Rich content formatting">
        {action("Bold", () => editor?.chain().focus().toggleBold().run(), !!editor?.isActive("bold"))}
        {action("Italic", () => editor?.chain().focus().toggleItalic().run(), !!editor?.isActive("italic"))}
        {action("H2", () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), !!editor?.isActive("heading", { level: 2 }))}
        {action("H3", () => editor?.chain().focus().toggleHeading({ level: 3 }).run(), !!editor?.isActive("heading", { level: 3 }))}
        {action("Bullets", () => editor?.chain().focus().toggleBulletList().run(), !!editor?.isActive("bulletList"))}
        {action("Numbered", () => editor?.chain().focus().toggleOrderedList().run(), !!editor?.isActive("orderedList"))}
        {action("Quote", () => editor?.chain().focus().toggleBlockquote().run(), !!editor?.isActive("blockquote"))}
        {action("Image URL", () => setShowImageInput((open) => !open))}
        {allowBlank && action("Insert blank", () => editor?.chain().focus().insertContent(" _____ ").run())}
        {action("Clear formatting", () => editor?.chain().focus().clearNodes().unsetAllMarks().run())}
      </div>
      {showImageInput && (
        <form onSubmit={addImage} className="flex gap-2 border-b border-slate-200 bg-blue-50 p-2">
          <input
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://… image URL"
            aria-label="Image URL"
            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-sm"
          />
          <button type="submit" disabled={!/^https?:\/\//i.test(imageUrl.trim())} className="rounded bg-[#594fb6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Insert</button>
        </form>
      )}
      <EditorContent editor={editor} style={{ minHeight }} />
      <div className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-400">
        Supports formatted text, lists, links, images by URL, and LaTeX such as $\\frac{a}{b}$.
      </div>
    </div>
  );
}
