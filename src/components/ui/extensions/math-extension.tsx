import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const MathComponent = ({ node, updateAttributes }: any) => {
  return (
    <NodeViewWrapper className="inline-block mx-1 cursor-pointer">
      <span
        className="katex-display"
        dangerouslySetInnerHTML={{
          __html: katex.renderToString(node.attrs.latex, { throwOnError: false }),
        }}
        onClick={() => {
          const newLatex = prompt('Edit LaTeX:', node.attrs.latex);
          if (newLatex !== null) {
            updateAttributes({ latex: newLatex });
          }
        }}
      />
    </NodeViewWrapper>
  );
};

export const MathExtension = Node.create({
  name: 'math',
  group: 'inline',
  inline: true,
  selectable: true,
  atom: true,

  addAttributes() {
    return {
      latex: {
        default: 'x^2',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'math-node' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['math-node', mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathComponent);
  },
});
