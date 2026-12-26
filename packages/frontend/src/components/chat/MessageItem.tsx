import { MarkdownContent } from './MarkdownContent';
import { ThinkingIndicator } from './ThinkingIndicator';
import { MemoryChip } from '../memory/MemoryChip';
import { shouldShowMemoryChip } from '../memory/memoryChipLabel';
import type { MemoryMeta, Message } from '../../pages/chat/types';

interface MessageItemProps {
  message: Message;
  sending: boolean;
  memory?: MemoryMeta;
  memoryPanelOpen: boolean;
  selectedAssistantId: string | null;
  onOpenMemory: (assistantId: string, trigger: HTMLElement) => void;
}

function formatHour(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MessageItem({
  message,
  sending,
  memory,
  memoryPanelOpen,
  selectedAssistantId,
  onOpenMemory,
}: MessageItemProps) {
  const showChip = message.role === 'assistant' && shouldShowMemoryChip(memory);
  const hour = formatHour(message.createdAt);

  if (message.role === 'user') {
    return (
      <article
        className="group flex justify-end rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
        tabIndex={0}
      >
        <div className="max-w-[min(100%,32rem)] rounded-2xl rounded-br-md bg-teal-700 px-4 py-2.5 text-white dark:bg-teal-600">
          <p className="whitespace-pre-wrap leading-relaxed">
            {message.content}
          </p>
          <time
            dateTime={message.createdAt}
            className="mt-1 block text-right text-xs text-teal-100 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
          >
            {hour}
          </time>
        </div>
      </article>
    );
  }

  return (
    <article
      className="group flex gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
      tabIndex={0}
    >
      <img
        src="/favicon.svg"
        alt=""
        width={28}
        height={28}
        className="mt-0.5 h-7 w-7 shrink-0 rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <div className="markdown leading-relaxed text-teal-950 dark:text-teal-50">
          {message.content ? (
            <MarkdownContent content={message.content} />
          ) : sending && message.id.startsWith('temp-assistant-') ? (
            <ThinkingIndicator />
          ) : null}
          {sending &&
            message.id.startsWith('temp-assistant-') &&
            message.content && (
              <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-teal-700 align-text-bottom motion-reduce:animate-none dark:bg-teal-300" />
            )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          {showChip && memory ? (
            <MemoryChip
              memory={memory}
              active={memoryPanelOpen && selectedAssistantId === message.id}
              onClick={(event) => onOpenMemory(message.id, event.currentTarget)}
            />
          ) : (
            <span />
          )}
          <time
            dateTime={message.createdAt}
            className="text-xs text-teal-800/70 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 dark:text-teal-300/70"
          >
            {hour}
          </time>
        </div>
      </div>
    </article>
  );
}
