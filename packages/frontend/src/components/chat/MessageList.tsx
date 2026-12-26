import { DaySeparator } from './DaySeparator';
import { isSameLocalDay } from './dayLabels';
import { MessageItem } from './MessageItem';
import type { MemoryMeta, Message } from '../../pages/chat/types';

interface MessageListProps {
  messages: Message[];
  loading: boolean;
  sending: boolean;
  endRef: React.RefObject<HTMLDivElement | null>;
  memoryByAssistantId: Record<string, MemoryMeta>;
  selectedMemory: MemoryMeta | null;
  memoryPanelOpen: boolean;
  onToggleMemory: (assistantId: string, trigger: HTMLElement) => void;
}

export function MessageList({
  messages,
  loading,
  sending,
  endRef,
  memoryByAssistantId,
  selectedMemory,
  memoryPanelOpen,
  onToggleMemory,
}: MessageListProps) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        {loading && !messages.length ? (
          <div className="text-center text-teal-800/70 dark:text-teal-300/70">
            Carregando mensagens...
          </div>
        ) : messages.length === 0 ? (
          <div className="mt-10 text-center text-teal-800/70 dark:text-teal-300/70">
            <img
              src="/favicon.svg"
              alt=""
              width={48}
              height={48}
              className="mx-auto mb-4 h-12 w-12 opacity-80"
            />
            <p className="font-display text-teal-900 dark:text-teal-100">
              Envie uma mensagem para começar!
            </p>
            <p className="mt-2 text-sm">
              O Memora lembra do contexto da conversa.
            </p>
          </div>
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
                  selectedMemory={selectedMemory}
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
