import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Block, BlockType, createBlockData } from './types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Code,
  Copy,
  Eye,
  FileText,
  GripVertical,
  Heading2,
  ImageIcon,
  Info,
  List,
  ListTree,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Network,
  Pencil,
  Plus,
  Redo2,
  Sigma,
  Table as TableIcon,
  Type,
  Undo2,
  Video,
  X,
} from 'lucide-react';
import { TextBlock } from './TextBlock';
import { ImageBlock } from './blocks/ImageBlock';
import { CalloutBlock } from './blocks/CalloutBlock';
import { HeadingBlock } from './blocks/HeadingBlock';
import { ListBlock } from './blocks/ListBlock';
import { QuoteBlock } from './blocks/QuoteBlock';
import { CodeBlock } from './blocks/CodeBlock';
import { TableBlock } from './blocks/TableBlock';
import { EquationBlock } from './blocks/EquationBlock';
import { VideoBlock } from './blocks/VideoBlock';
import { DiagramBlock } from './blocks/DiagramBlock';
import { ChartBlock } from './blocks/ChartBlock';
import { BlockRenderer } from '../view/BlockRenderer';

const BLOCK_TYPES: Record<BlockType, { label: string; icon: React.ReactNode }> = {
  text: { label: 'Text', icon: <Type className="h-[18px] w-[18px]" /> },
  heading: { label: 'Heading', icon: <Heading2 className="h-[18px] w-[18px]" /> },
  list: { label: 'List', icon: <List className="h-[18px] w-[18px]" /> },
  quote: { label: 'Quote', icon: <MessageSquareQuote className="h-[18px] w-[18px]" /> },
  callout: { label: 'Callout', icon: <Info className="h-[18px] w-[18px]" /> },
  image: { label: 'Image', icon: <ImageIcon className="h-[18px] w-[18px]" /> },
  video: { label: 'Video', icon: <Video className="h-[18px] w-[18px]" /> },
  code: { label: 'Code', icon: <Code className="h-[18px] w-[18px]" /> },
  table: { label: 'Table', icon: <TableIcon className="h-[18px] w-[18px]" /> },
  equation: { label: 'Equation', icon: <Sigma className="h-[18px] w-[18px]" /> },
  chart: { label: 'Chart', icon: <BarChart3 className="h-[18px] w-[18px]" /> },
  diagram: { label: 'Diagram', icon: <Network className="h-[18px] w-[18px]" /> },
};

const BLOCK_TYPE_ORDER: BlockType[] = [
  'text',
  'heading',
  'list',
  'quote',
  'callout',
  'image',
  'video',
  'diagram',
  'chart',
  'table',
  'equation',
  'code',
];

const RIBBON_GROUPS: { label: string; types: BlockType[] }[] = [
  { label: 'Text', types: ['text', 'heading', 'list', 'quote'] },
  { label: 'Media', types: ['image', 'video', 'diagram', 'chart'] },
  { label: 'Tables & math', types: ['table', 'equation', 'code', 'callout'] },
];

const newId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 11)
    : Math.random().toString(36).slice(2, 11);

const stripHtml = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

/** Plain text of one block — used for word count and outline labels. */
function blockPlainText(block: Block): string {
  const data = block.data ?? {};
  switch (block.type) {
    case 'text':
    case 'heading':
    case 'quote':
    case 'callout':
      return stripHtml(asText(data.content));
    case 'list':
      return (Array.isArray(data.items) ? data.items : []).map((i: unknown) => asText(i)).join(' ');
    case 'table': {
      const headers = Array.isArray(data.headers) ? data.headers : [];
      const rows = Array.isArray(data.rows) ? data.rows.flat() : [];
      return [...headers, ...rows].map((c: unknown) => asText(c)).join(' ');
    }
    case 'code':
      return asText(data.code);
    case 'equation':
      return asText(data.latex);
    case 'chart':
      return (Array.isArray(data.data) ? data.data : [])
        .map((point: any) => asText(point?.name))
        .join(' ');
    case 'diagram':
      return (Array.isArray(data.nodes) ? data.nodes : []).map((n: unknown) => asText(n)).join(' ');
    case 'image':
    case 'video':
      return asText(data.caption);
    default:
      return '';
  }
}

function blockOutlineLabel(block: Block): string {
  const data = block.data ?? {};
  const clipped = (value: string, fallback: string) => {
    const clean = value.trim();
    if (!clean) return fallback;
    return clean.length > 56 ? `${clean.slice(0, 56)}…` : clean;
  };

  switch (block.type) {
    case 'heading':
      return clipped(blockPlainText(block), 'Untitled heading');
    case 'text':
      return clipped(blockPlainText(block), 'Empty text block');
    case 'list': {
      const items: string[] = Array.isArray(data.items) ? data.items : [];
      return clipped(items.find((i) => asText(i).trim()) ?? '', 'Empty list');
    }
    case 'quote':
      return clipped(blockPlainText(block), 'Empty quote');
    case 'callout':
      return clipped(blockPlainText(block), 'Empty callout');
    case 'code':
      return `${asText(data.language) || 'text'} code`;
    case 'image':
      return clipped(asText(data.caption) || asText(data.url), 'Empty image');
    case 'video':
      return clipped(asText(data.caption) || asText(data.url), 'Empty video');
    case 'table':
      return 'Table';
    case 'equation':
      return clipped(asText(data.latex), 'Empty equation');
    case 'chart':
      return `${asText(data.chart_type) || 'bar'} chart`;
    case 'diagram':
      return clipped(
        (Array.isArray(data.nodes) ? data.nodes : []).map((n: unknown) => asText(n)).join(' → '),
        'Empty diagram'
      );
    default:
      return 'Block';
  }
}

const HISTORY_LIMIT = 60;

export const BlockEditor = ({ initialBlocks = [], onChange }: { initialBlocks?: Block[], onChange: (blocks: Block[]) => void }) => {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [showOutline, setShowOutline] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [insertAt, setInsertAt] = useState<number | null>(null);

  // Snapshot history for block-level undo/redo (add, delete, move, duplicate).
  const pastRef = useRef<Block[][]>([]);
  const futureRef = useRef<Block[][]>([]);
  const [historyTick, setHistoryTick] = useState(0);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const commit = useCallback(
    (next: Block[], recordHistory = true) => {
      if (recordHistory) {
        pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), blocks];
        futureRef.current = [];
        setHistoryTick((t) => t + 1);
      }
      setBlocks(next);
      onChange(next);
    },
    [blocks, onChange]
  );

  const undo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const previous = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [blocks, ...futureRef.current].slice(0, HISTORY_LIMIT);
    setBlocks(previous);
    onChange(previous);
    setHistoryTick((t) => t + 1);
  }, [blocks, onChange]);

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const [next, ...rest] = futureRef.current;
    futureRef.current = rest;
    pastRef.current = [...pastRef.current, blocks].slice(-HISTORY_LIMIT);
    setBlocks(next);
    onChange(next);
    setHistoryTick((t) => t + 1);
  }, [blocks, onChange]);

  // Escape closes the insert menu or leaves full screen.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (insertAt !== null) setInsertAt(null);
      else if (fullscreen) setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [insertAt, fullscreen]);

  const addBlock = (type: BlockType, at?: number) => {
    const block: Block = { id: newId(), type, data: createBlockData(type) };
    const index = at === undefined ? blocks.length : Math.max(0, Math.min(at, blocks.length));
    const next = [...blocks.slice(0, index), block, ...blocks.slice(index)];
    commit(next);
    setInsertAt(null);
    // Scroll the new block into view after the DOM updates.
    setTimeout(() => {
      const element = canvasRef.current?.querySelector(`[data-block-id="${block.id}"]`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const removeBlock = (id: string) => {
    commit(blocks.filter((b) => b.id !== id));
  };

  const duplicateBlock = (index: number) => {
    const source = blocks[index];
    const copy: Block = {
      id: newId(),
      type: source.type,
      data: JSON.parse(JSON.stringify(source.data ?? {})),
      ...(source.metadata ? { metadata: { ...source.metadata } } : {}),
    };
    const next = [...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)];
    commit(next);
  };

  const updateBlock = (id: string, data: Block['data']) => {
    commit(
      blocks.map((b) => (b.id === id ? { ...b, data } : b)),
      false
    );
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= blocks.length) return;

    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  const handleDrop = (target: number) => {
    if (dragIndex !== null && dragIndex !== target) {
      const next = [...blocks];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(target, 0, moved);
      commit(next);
    }
    setDragIndex(null);
    setDropIndex(null);
  };

  const scrollToBlock = (id: string) => {
    const element = canvasRef.current?.querySelector(`[data-block-id="${id}"]`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const stats = useMemo(() => {
    const plain = blocks.map(blockPlainText).filter(Boolean).join(' ');
    const words = plain.split(/\s+/).filter(Boolean).length;
    const chars = plain.length;
    const minutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
    return { words, chars, minutes };
  }, [blocks]);

  const undoDisabled = pastRef.current.length === 0;
  const redoDisabled = futureRef.current.length === 0;
  // historyTick forces re-render so the undo/redo disabled state stays current.
  void historyTick;

  const renderBlockContent = (block: Block) => {
    const blockProps = {
      data: block.data,
      onChange: (data: Block['data']) => updateBlock(block.id, data),
    };

    switch (block.type) {
      case 'text':
        return <TextBlock {...blockProps} />;
      case 'heading':
        return <HeadingBlock {...blockProps} />;
      case 'list':
        return <ListBlock {...blockProps} />;
      case 'quote':
        return <QuoteBlock {...blockProps} />;
      case 'callout':
        return <CalloutBlock {...blockProps} />;
      case 'image':
        return <ImageBlock {...blockProps} />;
      case 'video':
        return <VideoBlock {...blockProps} />;
      case 'code':
        return <CodeBlock {...blockProps} />;
      case 'table':
        return <TableBlock {...blockProps} />;
      case 'equation':
        return <EquationBlock {...blockProps} />;
      case 'chart':
        return <ChartBlock {...blockProps} />;
      case 'diagram':
        return <DiagramBlock {...blockProps} />;
      default:
        return null;
    }
  };

  const insertMenu = (
    <div className="sn-editor-insert-menu" role="menu" aria-label="Insert content block">
      {BLOCK_TYPE_ORDER.map((type) => (
        <button
          key={type}
          type="button"
          role="menuitem"
          className="sn-editor-insert-item"
          onClick={() => addBlock(type, insertAt ?? undefined)}
        >
          {BLOCK_TYPES[type].icon}
          <span>{BLOCK_TYPES[type].label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className={cn('sn-editor', fullscreen && 'sn-editor--fullscreen')}>
      {/* Editor top bar */}
      <div className="sn-editor-bar">
        <div className="sn-editor-bar-left">
          <span className="sn-editor-badge">Lesson editor</span>
          <span className="sn-editor-stat">{blocks.length} {blocks.length === 1 ? 'block' : 'blocks'}</span>
          <span className="sn-editor-stat">{stats.words} {stats.words === 1 ? 'word' : 'words'}</span>
          <span className="sn-editor-stat">{stats.chars} chars</span>
          {stats.words > 0 && <span className="sn-editor-stat">≈ {stats.minutes} min read</span>}
        </div>

        <div className="sn-editor-bar-right">
          <div className="sn-editor-segment" role="tablist" aria-label="Editor mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              className={cn('sn-editor-segment-btn', mode === 'edit' && 'sn-editor-segment-btn--active')}
              onClick={() => setMode('edit')}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'preview'}
              className={cn('sn-editor-segment-btn', mode === 'preview' && 'sn-editor-segment-btn--active')}
              onClick={() => setMode('preview')}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>

          <button
            type="button"
            className={cn('sn-editor-icon-btn', showOutline && 'sn-editor-icon-btn--active')}
            title={showOutline ? 'Hide outline' : 'Show outline'}
            aria-label={showOutline ? 'Hide outline' : 'Show outline'}
            aria-pressed={showOutline}
            onClick={() => setShowOutline((v) => !v)}
            disabled={mode === 'preview'}
          >
            <ListTree className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="sn-editor-icon-btn"
            title="Undo block change"
            aria-label="Undo block change"
            onClick={undo}
            disabled={undoDisabled || mode === 'preview'}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="sn-editor-icon-btn"
            title="Redo block change"
            aria-label="Redo block change"
            onClick={redo}
            disabled={redoDisabled || mode === 'preview'}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="sn-editor-icon-btn"
            title={fullscreen ? 'Exit full screen' : 'Full screen'}
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
            aria-pressed={fullscreen}
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Block ribbon — insert a block the way Word's Insert tab does */}
      {mode === 'edit' && (
        <div className="sn-word-ribbon" role="toolbar" aria-label="Insert content block">
          {RIBBON_GROUPS.map((group) => (
            <div key={group.label} className="sn-ribbon-group">
              <div className="sn-ribbon-items">
                {group.types.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className="sn-ribbon-btn"
                    title={`Insert ${BLOCK_TYPES[type].label.toLowerCase()} block`}
                    onClick={() => addBlock(type)}
                  >
                    {BLOCK_TYPES[type].icon}
                    <span>{BLOCK_TYPES[type].label}</span>
                  </button>
                ))}
              </div>
              <div className="sn-ribbon-label">{group.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Body — outline + canvas */}
      <div className="sn-editor-body">
        {showOutline && mode === 'edit' && (
          <aside className="sn-editor-outline" aria-label="Document outline">
            <p className="sn-editor-outline-title">Outline</p>
            {blocks.length === 0 ? (
              <p className="sn-editor-outline-empty">No blocks yet.</p>
            ) : (
              <ol className="sn-editor-outline-list">
                {blocks.map((block, index) => (
                  <li key={block.id}>
                    <button
                      type="button"
                      className="sn-editor-outline-item"
                      onClick={() => scrollToBlock(block.id)}
                      title={blockOutlineLabel(block)}
                    >
                      <span className="sn-editor-outline-index">{index + 1}</span>
                      <span className="sn-editor-outline-label">{blockOutlineLabel(block)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        )}

        <div className="sn-word-canvas" ref={canvasRef}>
          {mode === 'preview' ? (
            <div className="sn-word-page">
              {blocks.length > 0 ? (
                <div className="sn-editor-preview">
                  <BlockRenderer blocks={blocks} />
                </div>
              ) : (
                <div className="py-24 text-center text-sm text-slate-400">
                  Nothing to preview yet. Switch back to Edit and add content blocks.
                </div>
              )}
            </div>
          ) : (
            <div className="sn-word-page">
              {blocks.map((block, index) => (
                <React.Fragment key={block.id}>
                  <div
                    data-block-id={block.id}
                    onDragOver={(event) => {
                      if (dragIndex === null) return;
                      event.preventDefault();
                      setDropIndex(index);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleDrop(index);
                    }}
                    className={cn(
                      'sn-block group relative -mx-2 rounded-[3px] px-2 py-1 transition-colors hover:bg-[#faf9f8]',
                      dropIndex === index && dragIndex !== null && dragIndex !== index
                        ? 'ring-2 ring-inset ring-[#0f6cbd]'
                        : '',
                      dragIndex === index ? 'opacity-50' : ''
                    )}
                  >
                    <span className="sn-block-type-chip">{BLOCK_TYPES[block.type]?.label ?? block.type}</span>
                    <div className="sn-block-tools">
                      <div
                        draggable
                        onDragStart={() => setDragIndex(index)}
                        onDragEnd={() => {
                          setDragIndex(null);
                          setDropIndex(null);
                        }}
                        className="cursor-grab p-1 text-slate-400 active:cursor-grabbing"
                        title="Drag to reorder"
                        aria-label="Drag to reorder block"
                        role="button"
                        tabIndex={0}
                      >
                        <GripVertical className="h-4 w-4" />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-slate-400 hover:text-slate-700"
                        onClick={() => moveBlock(index, 'up')}
                        disabled={index === 0}
                        title="Move block up"
                        aria-label="Move block up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-slate-400 hover:text-slate-700"
                        onClick={() => moveBlock(index, 'down')}
                        disabled={index === blocks.length - 1}
                        title="Move block down"
                        aria-label="Move block down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-slate-400 hover:text-slate-700"
                        onClick={() => duplicateBlock(index)}
                        title="Duplicate block"
                        aria-label="Duplicate block"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-slate-400 hover:text-red-600"
                        onClick={() => removeBlock(block.id)}
                        title="Remove block"
                        aria-label="Remove block"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="min-w-0">{renderBlockContent(block)}</div>
                  </div>

                  {/* Insert between blocks */}
                  <div className="sn-editor-insert-row">
                    <button
                      type="button"
                      className="sn-editor-insert-btn"
                      title="Insert a block here"
                      aria-label={`Insert a block after block ${index + 1}`}
                      onClick={() => setInsertAt(index + 1)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </React.Fragment>
              ))}

              {blocks.length === 0 && (
                <div className="py-24 text-center text-sm text-slate-400">
                  Start your lesson by inserting a Text block, or pick any block from the ribbon above.
                </div>
              )}

              {blocks.length > 0 && (
                <div className="sn-editor-add-row">
                  <button
                    type="button"
                    className="sn-editor-add-btn"
                    onClick={() => setInsertAt(blocks.length)}
                  >
                    <Plus className="h-4 w-4" />
                    Add block
                  </button>
                </div>
              )}

              {insertAt !== null && (
                <>
                  <button
                    type="button"
                    className="sn-editor-insert-backdrop"
                    aria-label="Close insert menu"
                    onClick={() => setInsertAt(null)}
                  />
                  {insertMenu}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
