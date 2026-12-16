"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Button } from "@/components/ui/button";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Heading2,
  Sigma,
  Undo2,
  Redo2,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
  /** "document" drops the box and toolbar chrome so the editor reads like page text. */
  variant?: "default" | "document";
}

/**
 * RichTextEditor Component
 *
 * Lightweight Tiptap editor used for exam instructions and shared material.
 * The value is plain HTML; the backend sanitizes it before it is stored.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeight = 140,
  disabled = false,
  ariaLabel,
  id,
  variant = "default",
}: RichTextEditorProps) {
  const isDocument = variant === "document";

  const editor = useEditor({
    extensions: [StarterKit],
    content: value || "",
    editable: !disabled,
    // Next.js renders this component on the server first — the editor only
    // attaches to the DOM on the client.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: isDocument
          ? "prose prose-sm max-w-none min-h-[120px] px-0.5 py-1 focus:outline-none"
          : "prose prose-sm max-w-none min-h-[120px] px-3 py-2 focus:outline-none",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        ...(id ? { id } : {}),
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getHTML());
    },
  });

  // Keep the editor in sync with values that arrive from the server (an exam
  // that is loaded for editing) without touching the cursor while typing.
  useEffect(() => {
    if (!editor) return;

    const incoming = value || "";

    if (incoming !== editor.getHTML()) {
      editor.commands.setContent(incoming, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (!editor) return;

    editor.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor) {
    return (
      <div
        className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm text-muted-foreground"
        style={{ minHeight }}
      >
        Loading editor…
      </div>
    );
  }

  const tool = (
    label: string,
    icon: React.ReactNode,
    active: boolean,
    action: () => void,
    disabled?: boolean,
  ) => (
    <Button
      type="button"
      variant={active ? "default" : "ghost"}
      size="icon"
      className="h-7 w-7"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </Button>
  );

  return (
    <div
      className={
        isDocument
          ? "bg-transparent"
          : "rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1"
      }
    >
      <div
        className={
          isDocument
            ? "mb-1 flex flex-wrap items-center gap-0.5"
            : "flex flex-wrap items-center gap-1 border-b border-input bg-muted/40 px-2 py-1"
        }
      >
        {tool("Bold", <Bold className="h-4 w-4" />, editor.isActive("bold"), () =>
          editor.chain().focus().toggleBold().run()
        )}
        {tool("Italic", <Italic className="h-4 w-4" />, editor.isActive("italic"), () =>
          editor.chain().focus().toggleItalic().run()
        )}
        {tool("Heading", <Heading2 className="h-4 w-4" />, editor.isActive("heading", { level: 2 }), () =>
          editor.chain().focus().toggleHeading({ level: 2 }).run()
        )}
        {tool("Bullet list", <List className="h-4 w-4" />, editor.isActive("bulletList"), () =>
          editor.chain().focus().toggleBulletList().run()
        )}
        {tool("Numbered list", <ListOrdered className="h-4 w-4" />, editor.isActive("orderedList"), () =>
          editor.chain().focus().toggleOrderedList().run()
        )}
        {tool("Quote", <Quote className="h-4 w-4" />, editor.isActive("blockquote"), () =>
          editor.chain().focus().toggleBlockquote().run()
        )}
        {tool("Math", <Sigma className="h-4 w-4" />, false, () => {
          const formula = window.prompt("Enter a LaTeX formula (for example: x^2 + y^2 = z^2)");
          if (!formula) return;
          editor.chain().focus().insertContent(`\\(${formula}\\)`).run();
        })}
        <div className="ml-auto flex items-center gap-1">
          {tool("Undo", <Undo2 className="h-4 w-4" />, false, () => editor.chain().focus().undo().run())}
          {tool("Redo", <Redo2 className="h-4 w-4" />, false, () => editor.chain().focus().redo().run())}
        </div>
      </div>

      {placeholder ? (
        <div className={`${isDocument ? "px-0.5" : "px-3"} pt-2 text-xs text-muted-foreground`}>
          {placeholder}
        </div>
      ) : null}

      <div style={{ minHeight }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

export default RichTextEditor;
