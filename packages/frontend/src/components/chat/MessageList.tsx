import type { RefObject, UIEvent } from 'react';
import { DaySeparator } from './DaySeparator';
import { EmptyChatState } from './EmptyChatState';
import { isSameLocalDay } from './dayLabels';
import { MessageItem } from './MessageItem';
import { MessageListSkeleton } from './MessageListSkeleton';
import type { MemoryMeta, Message } from '../../pages/chat/types';

interface MessageListProps {
  messages: Message[];
  loading: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  sending: boolean;
  firstName?: string;
  endRef: RefObject<HTMLDivElement | null>;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScroll: (event: UIEvent<HTMLDivElement>) => void;
  onLoadOlder: () => void;
  memoryByAssistantId: Record<string, MemoryMeta>;
  selectedAssistantId: string | null;
  memoryPanelOpen: boolean;
  onToggleMemory: (assistantId: string, trigger: HTMLElement) => void;
  onPickSuggestion: (text: string) => void;
}

export function MessageList({
  messages,
  loading,
  loadingOlder,
  hasMore,
  sending,
  firstName,
  endRef,
  scrollContainerRef,
  onScroll,
  onLoadOlder,
  memoryByAssistantId,
  selectedAssistantId,
  memoryPanelOpen,
  onToggleMemory,
  onPickSuggestion,
}: MessageListProps) {
  return (
    <div
      ref={scrollContainerRef}
      onScroll={onScroll}
      className="flex-1 overflow-y-auto"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        {loadingOlder ? (
          <p
            className="text-center font-sans text-xs text-teal-700/70 dark:text-teal-200/60"
            aria-live="polite"
          >
            Carregando mensagens anteriores...
          </p>
        ) : hasMore && messages.length > 0 ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onLoadOlder}
              className="font-sans text-xs text-teal-700/80 underline-offset-2 transition hover:text-teal-900 hover:underline dark:text-teal-200/70 dark:hover:text-teal-100"
            >
              Carregar mensagens anteriores
            </button>
          </div>
        ) : null}
        {loading && !messages.length ? (
          <MessageListSkeleton />
        ) : messages.length === 0 ? (
          <EmptyChatState
            firstName={firstName}
            onPickSuggestion={onPickSuggestion}
          />
        ) : (
          messages.map((msg, index) => {
            const createdAt = new Date(msg.createdAt);
            const previous =
              index > 0 ? new Date(messages[index - 1].createdAt) : null;
            const showDay = !previous || !isSameLocalDay(previous, createdAt);

            return (
              <div key={msg.id} className="flex flex-col gap-6">
                {showDay ? <DaySeparator date={createdAt} /> : null}
                <MessageItem
                  message={msg}
                  sending={sending}
                  memory={memoryByAssistantId[msg.id]}
                  memoryPanelOpen={memoryPanelOpen}
                  selectedAssistantId={selectedAssistantId}
                  onOpenMemory={onToggleMemory}
                />
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
