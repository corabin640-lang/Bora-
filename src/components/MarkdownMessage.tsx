import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, ExternalLink, Globe } from 'lucide-react';
import type { SourceItem } from '../types';

interface CodeBlockProps {
  className?: string;
  children?: ReactNode;
}

function CodeBlock({ className, children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : 'code';
  const codeText = String(children ?? '').replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-white/10 bg-[#090710]">
      <div className="flex items-center justify-between border-b border-white/8 bg-white/[0.03] px-3 py-1.5">
        <span className="font-mono text-[11px] font-medium text-violet-200/80">
          {language}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>কপি হয়েছে</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>কপি</span>
            </>
          )}
        </button>
      </div>
      <pre className="chat-scroll overflow-x-auto p-3 text-[12.5px] leading-relaxed font-mono text-pink-50/95">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

interface MarkdownMessageProps {
  text: string;
  isUser?: boolean;
  sources?: SourceItem[];
}

export function MarkdownMessage({ text, isUser = false, sources }: MarkdownMessageProps) {
  if (isUser) {
    return (
      <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.55] text-white">
        {text}
      </p>
    );
  }

  return (
    <div className="space-y-1.5 break-words text-[15px] leading-[1.6] text-[#f3eff8]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="marker:text-pink-400">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          em: ({ children }) => <em className="text-pink-100/95">{children}</em>,
          h1: ({ children }) => (
            <h1 className="mt-2 mb-1 text-lg font-semibold text-white">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-2 mb-1 text-base font-semibold text-white">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-1.5 mb-1 text-[15px] font-semibold text-pink-100">
              {children}
            </h3>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition-colors hover:text-cyan-200"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 rounded-lg border border-pink-400/20 bg-pink-500/[0.06] px-3 py-2 text-pink-50/90">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const isBlock = Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return (
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[12.5px] text-pink-200">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-white/10">
              <table className="min-w-full divide-y divide-white/10 text-left text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-white/[0.05] px-2.5 py-1.5 font-semibold text-white">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-t border-white/5 px-2.5 py-1.5 text-white/85">
              {children}
            </td>
          ),
        }}
      >
        {text}
      </ReactMarkdown>

      {sources && sources.length > 0 && (
        <div className="mt-2.5 border-t border-white/10 pt-2">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-cyan-300/90">
            <Globe className="h-3 w-3" />
            <span>Google সার্চ সূত্র</span>
          </div>
          <div className="flex flex-col gap-1">
            {sources.map((src) => {
              let hostname = src.url;
              try {
                hostname = new URL(src.url).hostname.replace(/^www\./, '');
              } catch {
                // Keep raw URL
              }
              return (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[12px] text-white/80 transition-colors hover:bg-cyan-500/15 hover:text-cyan-100"
                >
                  <span className="truncate">
                    {src.title || hostname}
                    <span className="ml-1.5 text-[11px] text-white/40">{hostname}</span>
                  </span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
