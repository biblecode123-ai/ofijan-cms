"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { Button } from "@/components/ui/button";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Heading1, Heading2, Heading3, Pilcrow,
  List, ListOrdered, Quote, Code, Minus, Link2, ImagePlus, Sigma,
  Undo2, Redo2, RemoveFormatting,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeight = 260,
  disabled = false,
  ariaLabel,
  id,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      // StarterKit v3 already bundles Link; disable it before registering
      // our configured Link extension to avoid duplicate ProseMirror names.
      StarterKit.configure({ link: false }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: value || "",
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose prose-sm sm:prose-base max-w-none min-h-[240px] px-4 py-3 focus:outline-none",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        ...(id ? { id } : {}),
      },
    },
    onUpdate: ({ editor: instance }) => onChange(instance.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    const incoming = value || "";
    if (incoming !== editor.getHTML()) {
      editor.commands.setContent(incoming, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor) {
    return (
      <div className="rounded-md border border-input bg-muted/30 px-3 py-3 text-sm text-muted-foreground" style={{ minHeight }}>
        Loading lesson editor…
      </div>
    );
  }

  const tool = (
    label: string,
    icon: React.ReactNode,
    active: boolean,
    action: () => void,
    unavailable = false,
  ) => (
    <Button
      key={label}
      type="button"
      variant={active ? "default" : "ghost"}
      size="icon"
      className="h-8 w-8 shrink-0"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled || unavailable}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </Button>
  );

  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const raw = window.prompt("Enter a link URL (https://…)", previous || "https://");
    if (raw === null) return;
    const href = raw.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    try {
      const parsed = new URL(href);
      if (!["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) {
        window.alert("Only http, https, mailto and tel links are allowed.");
        return;
      }
    } catch {
      window.alert("Enter a valid absolute URL.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const insertImage = () => {
    const raw = window.prompt("Enter the image URL. For uploaded images, add the image as a Short Note attachment.");
    if (!raw) return;
    try {
      const parsed = new URL(raw.trim());
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
      editor.chain().focus().setImage({ src: parsed.toString(), alt: "Lesson image" }).run();
    } catch {
      window.alert("Enter a valid http or https image URL.");
    }
  };

  const insertFormula = () => {
    const formula = window.prompt("Enter a LaTeX formula (example: \\frac{a}{b} = c)");
    if (!formula?.trim()) return;
    editor.chain().focus().insertContent({
      type: "paragraph",
      content: [{ type: "text", text: `\\(${formula.trim()}\\)` }],
    }).run();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
      <div className="flex flex-wrap items-center gap-1 border-b border-input bg-muted/40 p-2" role="toolbar" aria-label="Lesson formatting">
        {tool("Paragraph", <Pilcrow className="h-4 w-4" />, editor.isActive("paragraph"), () => editor.chain().focus().setParagraph().run())}
        {tool("Heading 1", <Heading1 className="h-4 w-4" />, editor.isActive("heading", { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run())}
        {tool("Heading 2", <Heading2 className="h-4 w-4" />, editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {tool("Heading 3", <Heading3 className="h-4 w-4" />, editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
        <span className="mx-1 h-6 border-l border-border" />
        {tool("Bold", <Bold className="h-4 w-4" />, editor.isActive("bold"), () => editor.chain().focus().toggleBold().run())}
        {tool("Italic", <Italic className="h-4 w-4" />, editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run())}
        {tool("Underline", <UnderlineIcon className="h-4 w-4" />, editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run())}
        {tool("Strikethrough", <Strikethrough className="h-4 w-4" />, editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run())}
        {tool("Bullet list", <List className="h-4 w-4" />, editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
        {tool("Numbered list", <ListOrdered className="h-4 w-4" />, editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
        {tool("Block quote", <Quote className="h-4 w-4" />, editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
        {tool("Code block", <Code className="h-4 w-4" />, editor.isActive("codeBlock"), () => editor.chain().focus().toggleCodeBlock().run())}
        {tool("Horizontal divider", <Minus className="h-4 w-4" />, false, () => editor.chain().focus().setHorizontalRule().run())}
        <span className="mx-1 h-6 border-l border-border" />
        {tool("Add link", <Link2 className="h-4 w-4" />, editor.isActive("link"), setLink)}
        {tool("Remove link", <RemoveFormatting className="h-4 w-4" />, false, () => editor.chain().focus().extendMarkRange("link").unsetLink().run(), !editor.isActive("link"))}
        {tool("Insert image by URL", <ImagePlus className="h-4 w-4" />, false, insertImage)}
        {tool("Insert LaTeX", <Sigma className="h-4 w-4" />, false, insertFormula)}
        <div className="ml-auto flex items-center gap-1">
          {tool("Undo", <Undo2 className="h-4 w-4" />, false, () => editor.chain().focus().undo().run(), !editor.can().undo())}
          {tool("Redo", <Redo2 className="h-4 w-4" />, false, () => editor.chain().focus().redo().run(), !editor.can().redo())}
        </div>
      </div>
      {placeholder ? <div className="border-b border-border/60 px-4 py-2 text-xs text-muted-foreground">{placeholder}</div> : null}
      <div style={{ minHeight }} className="sn-rich-text-editor">
        <EditorContent editor={editor} />
      </div>
      <div className="flex items-center justify-between border-t border-border/60 bg-muted/20 px-3 py-1.5 text-xs text-muted-foreground">
        <span>Lesson content · headings · lists · links · images · formulas</span>
        <span>{editor.getText().trim() ? editor.getText().trim().split(/\\s+/).length : 0} words</span>
      </div>
    </div>
  );
}

export default RichTextEditor;
