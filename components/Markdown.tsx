'use client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/common';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CopyButton({ value, label = false }: { value: string; label?: boolean }) {
  const [copied, setCopied] = useState(false);
  return <button className="copy-button" title={copied ? 'Copiado' : 'Copiar'} aria-label={copied ? 'Copiado' : 'Copiar'} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  }}>{copied ? <Check size={15}/> : <Copy size={15}/>} {label && (copied ? 'Copiado' : 'Copiar')}</button>;
}
function CodeBlock({ code, language }: { code: string; language: string }) {
  const html = language && hljs.getLanguage(language) ? hljs.highlight(code, { language, ignoreIllegals: true }).value : undefined;
  return <div className="code-block"><div className="code-head"><span>{language || 'texto'}</span><CopyButton value={code} label/></div>
    <pre>{html ? <code dangerouslySetInnerHTML={{ __html: html }}/> : <code>{code}</code>}</pre></div>;
}
export function Markdown({ content }: { content: string }) {
  return <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{
    pre({ children }) { return <>{children}</>; },
    code({ className, children, ...props }) {
      const code = String(children).replace(/\n$/, '');
      const language = /language-([\w-]+)/.exec(className || '')?.[1] || '';
      return language || String(children).includes('\n') ? <CodeBlock code={code} language={language}/> : <code className={className} {...props}>{children}</code>;
    },
    a({ href, children }) { return <a href={href} target="_blank" rel="noreferrer">{children}</a>; },
    table({ children }) { return <div className="table-scroll"><table>{children}</table></div>; }
  }}>{content}</ReactMarkdown></div>;
}
