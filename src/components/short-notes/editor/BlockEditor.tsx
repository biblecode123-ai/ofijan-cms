import React, { useState } from 'react';
import { Block, BlockType, createBlockData } from './types';
import { Button } from '@/components/ui/button';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Code,
  GripVertical,
  Heading2,
  ImageIcon,
  Info,
  List,
  MessageSquareQuote,
  Network,
  Sigma,
  Table as TableIcon,
  Type,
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

const RIBBON_GROUPS: { label: string; types: BlockType[] }[] = [
  { label: 'Text', types: ['text', 'heading', 'list', 'quote'] },
  { label: 'Media', types: ['image', 'video', 'diagram', 'chart'] },
  { label: 'Tables & math', types: ['table', 'equation', 'code', 'callout'] },
];

export const BlockEditor = ({ initialBlocks = [], onChange }: { initialBlocks?: Block[], onChange: (blocks: Block[]) => void }) => {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const updateBlocks = (newBlocks: Block[]) => {
    setBlocks(newBlocks);
    onChange(newBlocks);
  };

  const addBlock = (type: BlockType) => {
    updateBlocks([
      ...blocks,
      {
        id: Math.random().toString(36).slice(2, 11),
        type,
        data: createBlockData(type),
      },
    ]);
  };

  const removeBlock = (id: string) => {
    updateBlocks(blocks.filter((b) => b.id !== id));
  };

  const updateBlock = (id: string, data: Block['data']) => {
    updateBlocks(blocks.map((b) => (b.id === id ? { ...b, data } : b)));
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= blocks.length) return;

    const newBlocks = [...blocks];
    [newBlocks[index], newBlocks[target]] = [newBlocks[target], newBlocks[index]];
    updateBlocks(newBlocks);
  };

  const handleDrop = (target: number) => {
    if (dragIndex !== null && dragIndex !== target) {
      const newBlocks = [...blocks];
      const [moved] = newBlocks.splice(dragIndex, 1);
      newBlocks.splice(target, 0, moved);
      updateBlocks(newBlocks);
    }
    setDragIndex(null);
    setDropIndex(null);
  };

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

  return (
    <div className="sn-word">
      {/* Ribbon — insert a block the way Word's Insert tab does */}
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

      {/* Document page */}
      <div className="sn-word-canvas">
        <div className="sn-word-page">
          {blocks.map((block, index) => (
            <div
              key={block.id}
              onDragOver={(event) => {
                if (dragIndex === null) return;
                event.preventDefault();
                setDropIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDrop(index);
              }}
              className={`sn-block group relative -mx-2 rounded-[3px] px-2 py-1 transition-colors hover:bg-[#faf9f8] ${
                dropIndex === index && dragIndex !== null && dragIndex !== index
                  ? 'ring-2 ring-inset ring-[#0f6cbd]'
                  : ''
              } ${dragIndex === index ? 'opacity-50' : ''}`}
            >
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
                  aria-label="Move block down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 text-slate-400 hover:text-red-600"
                  onClick={() => removeBlock(block.id)}
                  aria-label="Remove block"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="min-w-0">{renderBlockContent(block)}</div>
            </div>
          ))}

          {blocks.length === 0 && (
            <div className="py-24 text-center text-sm text-slate-400">
              Start your lesson by inserting a Text block, or pick any block from the ribbon above.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
