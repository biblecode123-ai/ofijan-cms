declare module 'react-quill-new' {
  import { Component } from 'react';
  export interface QuillProps {
    theme?: string;
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
    onChangeSelection?: (range: any, source: string) => void;
    onFocus?: () => void;
    onBlur?: (prev: any) => void;
    onKeyPress?: (range: any) => void;
    onKeyDown?: (range: any) => void;
    modules?: Record<string, any>;
    formats?: any[];
    placeholder?: string;
    readOnly?: boolean;
    bounds?: string | HTMLElement;
    scrollingContainer?: string | HTMLElement;
    preserveWhitespace?: boolean;
    style?: React.CSSProperties;
    className?: string;
    children?: React.ReactNode;
    tabIndex?: number;
    id?: string;
    maxLength?: number;
    minLength?: number;
  }
  const ReactQuill: Component<QuillProps>;
  export default ReactQuill;

  // Quill namespace for types
  export namespace Quill {
    export interface Range {
      index: number;
      length: number;
    }
  }
}
