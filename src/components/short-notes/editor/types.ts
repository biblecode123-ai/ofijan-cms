export type BlockType =
  | 'text'
  | 'heading'
  | 'list'
  | 'quote'
  | 'image'
  | 'video'
  | 'callout'
  | 'table'
  | 'code'
  | 'equation'
  | 'chart'
  | 'diagram';

export interface Block {
  id: string;
  type: BlockType;
  data: Record<string, any>;
  metadata?: Record<string, any>;
}

/** Sensible empty shape for each block type, so renderers never see undefined fields. */
export const createBlockData = (type: BlockType): Record<string, any> => {
  switch (type) {
    case 'text':
      return { content: '' };
    case 'heading':
      return { level: 2, content: '' };
    case 'list':
      return { style: 'bullet', items: [''] };
    case 'quote':
      return { content: '', attribution: '' };
    case 'image':
      return { url: '', caption: '' };
    case 'video':
      return { url: '', caption: '' };
    case 'callout':
      return { type: 'info', content: '' };
    case 'table':
      return { headers: ['Column 1', 'Column 2'], rows: [['', '']] };
    case 'code':
      return { language: 'javascript', code: '' };
    case 'equation':
      return { latex: '', display: true };
    case 'chart':
      return { chart_type: 'bar', data: [{ name: 'A', value: 0 }, { name: 'B', value: 0 }] };
    case 'diagram':
      return { nodes: [''] };
    default:
      return {};
  }
};
