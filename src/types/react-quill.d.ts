import type { Quill } from 'quill';

declare module 'react-quill' {
  import { ComponentType } from 'react';
  
  interface QuillProps {
    theme?: string;
    value?: string;
    defaultValue?: string;
    onChange?: (content: string, delta: any, source: string, editor: any) => void;
    onChangeSelection?: (range: any, source: string, editor: any) => void;
    onSelectionChange?: (range: any, source: string, editor: any) => void;
    modules?: Record<string, any>;
    formats?: string[];
    placeholder?: string;
    readOnly?: boolean;
    bounds?: string | HTMLElement;
    scrollingContainer?: string | HTMLElement;
    children?: any;
    preserveWhitespace?: boolean;
    className?: string;
    style?: React.CSSProperties;
  }

  const ReactQuill: ComponentType<QuillProps> & {
    Quill: typeof Quill;
  };

  export default ReactQuill;
  export { ReactQuill };
  export type { QuillProps };
}
