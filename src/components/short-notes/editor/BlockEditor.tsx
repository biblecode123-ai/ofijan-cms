
import React, { useState } from 'react';
import { Block, BlockType } from './types';
import { Button } from "@/components/ui/button";
import { Plus, X, ArrowUp, ArrowDown } from "lucide-react";
import { TextBlock } from './TextBlock';

export const BlockEditor = ({ initialBlocks = [], onChange }: { initialBlocks?: Block[], onChange: (blocks: Block[]) => void }) => {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);

  const updateBlocks = (newBlocks: Block[]) => {
    setBlocks(newBlocks);
    onChange(newBlocks);
  };

  const addBlock = (type: BlockType) => {
    const newBlock: Block = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      data: type === 'text' ? { content: '' } : type === 'heading' ? { level: 2, content: '' } : {},
    };
    updateBlocks([...blocks, newBlock]);
  };

  const removeBlock = (id: string) => {
    updateBlocks(blocks.filter(b => b.id !== id));
  };

  const updateBlock = (id: string, data: any) => {
    updateBlocks(blocks.map(b => b.id === id ? { ...b, data } : b));
  };

  const moveBlock = (id: string, direction: 'up' | 'down') => {
    const index = blocks.findIndex(b => b.id === id);
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === blocks.length - 1)) return;
    
    const newBlocks = [...blocks];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newBlocks[index], newBlocks[swapIndex]] = [newBlocks[swapIndex], newBlocks[index]];
    updateBlocks(newBlocks);
  };

  const renderBlockContent = (block: Block) => {
    switch (block.type) {
      case 'text':
        return <TextBlock data={block.data} onChange={(data) => updateBlock(block.id, data)} />;
      default:
        return <div>{block.type} block renderer not implemented</div>;
    }
  };

  return (
    <div className="space-y-4">
      {blocks.map(block => (
        <div key={block.id} className="flex gap-2 items-start p-4 border rounded">
          <div className="flex flex-col gap-1">
            <Button size="icon" variant="ghost" onClick={() => moveBlock(block.id, 'up')}><ArrowUp className="h-4 w-4"/></Button>
            <Button size="icon" variant="ghost" onClick={() => moveBlock(block.id, 'down')}><ArrowDown className="h-4 w-4"/></Button>
          </div>
          <div className="flex-grow">
            {renderBlockContent(block)}
          </div>
          <Button size="icon" variant="ghost" onClick={() => removeBlock(block.id)}><X className="h-4 w-4"/></Button>
        </div>
      ))}
      
      <div className="flex gap-2">
        {(['text', 'heading', 'image', 'callout', 'table'] as BlockType[]).map(type => (
          <Button key={type} onClick={() => addBlock(type)} variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" /> Add {type}
          </Button>
        ))}
      </div>
    </div>
  );
};
