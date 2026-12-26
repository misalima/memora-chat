import { useRef, useState, type ComponentProps } from 'react';
import type { ExtraProps } from 'react-markdown';

type CodeBlockProps = ComponentProps<'pre'> & ExtraProps;

export function CodeBlock({ children, node, ...props }: CodeBlockProps) {
  void node;
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="group/code relative">
      <pre ref={preRef} {...props}>
        {children}
      </pre>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label="Copiar código"
        className="absolute right-2 top-2 rounded-md border border-teal-100 bg-white/90 px-2 py-1 text-xs text-teal-800 opacity-100 shadow-sm transition hover:bg-teal-50 md:opacity-0 md:group-hover/code:opacity-100 md:group-focus-within/code:opacity-100 dark:border-white/10 dark:bg-[#0a1414]/90 dark:text-teal-100 dark:hover:bg-white/[0.08]"
      >
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );
}
