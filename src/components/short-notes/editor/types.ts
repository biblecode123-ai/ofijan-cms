
export type BlockType = 'text' | 'heading' | 'image' | 'callout' | 'table' | 'code' | 'chart' | 'video';

export interface Block {
  id: string;
  type: BlockType;
  data: any;
}
