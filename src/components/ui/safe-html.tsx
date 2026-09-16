"use client";

import DOMPurify from 'dompurify';
import React from 'react';
import { renderMathInHtml } from '@/components/ui/math-text';

interface SafeHTMLProps {
  html: string;
  className?: string;
  tag?: keyof JSX.IntrinsicElements;
}

/**
 * SafeHTML Component - Renders HTML content safely by sanitizing it first
 * Prevents XSS attacks by removing malicious scripts and dangerous elements
 */
export const SafeHTML: React.FC<SafeHTMLProps> = ({ 
  html, 
  className = '', 
  tag: Tag = 'div' 
}) => {
  // Configure DOMPurify for security
  const cleanHTML = React.useMemo(() => {
    if (!html) return '';
    
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'em', 'u', 'i', 'b',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li',
        'a', 'span', 'div',
        'blockquote', 'code', 'pre',
        'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: [
        'href', 'title', 'alt', 'class', 'id',
        'style', 'target', 'rel'
      ],
      ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|data):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      ADD_ATTR: ['target'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
      FORBID_ATTR: ['onclick', 'onload', 'onerror', 'onmouseover', 'onfocus', 'onblur'],
      KEEP_CONTENT: false,
    });
  }, [html]);

  // Question/option text often carries LaTeX ($...$, \(...\), $$...$$) that
  // survives sanitization as plain text nodes — render it as math after the
  // security pass. Tags pass through untouched; only text nodes change.
  const displayHTML = React.useMemo(() => renderMathInHtml(cleanHTML), [cleanHTML]);

  return <Tag className={className} dangerouslySetInnerHTML={{ __html: displayHTML }} />;
};

/**
 * SafeText Component - Renders text content with basic formatting, no HTML
 */
export const SafeText: React.FC<{ text: string; className?: string }> = ({ 
  text, 
  className = '' 
}) => {
  const cleanText = React.useMemo(() => {
    if (!text) return '';
    // Escape HTML entities and remove any potential script content
    return text
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }, [text]);

  return <span className={className}>{cleanText}</span>;
};

/**
 * SafeLink Component - Renders external links safely
 */
export const SafeLink: React.FC<{
  href: string;
  children: React.ReactNode;
  className?: string;
  external?: boolean;
}> = ({ href, children, className = '', external = true }) => {
  const cleanHref = React.useMemo(() => {
    if (!href) return '#';
    
    // Basic URL validation
    try {
      const url = new URL(href, window.location.origin);
      // Only allow http, https, mailto, tel protocols
      if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
        return '#';
      }
      return url.toString();
    } catch {
      return '#';
    }
  }, [href]);

  return (
    <a 
      href={cleanHref}
      className={className}
      {...(external && cleanHref.startsWith('http') ? { 
        target: '_blank', 
        rel: 'noopener noreferrer' 
      } : {})}
    >
      {children}
    </a>
  );
};

export default SafeHTML;
