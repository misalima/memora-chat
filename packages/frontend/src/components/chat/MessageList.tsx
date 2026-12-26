import { DaySeparator } from './DaySeparator';
import { EmptyChatState } from './EmptyChatState';
import { isSameLocalDay } from './dayLabels';
import { MessageItem } from './MessageItem';
import { MessageListSkeleton } from './MessageListSkeleton';
import type { MemoryMeta, Message } from '../../pages/chat/types';

interface MessageListProps {
  messages: Message[];
  loading: boolean;
  sending: boolean;
  firstName?: string;
  endRef: React.RefObject<HTMLDivElement | null>;
  memoryByAssistantId: Record<string, MemoryMeta>;
  selectedAssistantId: string | null;
  memoryPanelOpen: boolean;
  onToggleMemory: (assistantId: string, trigger: HTMLElement) => void;
  onPickSuggestion: (text: string) => void;
}

export function MessageList({
  messages,
  loading,
  sending,
  firstName,
  endRef,
  memoryByAssistantId,
  selectedAssistantId,
  memoryPanelOpen,
  onToggleMemory,
  onPickSuggestion,
}: MessageListProps) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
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
