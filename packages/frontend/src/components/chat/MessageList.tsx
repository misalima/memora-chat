import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MemoryChip } from '../memory/MemoryChip';
import { shouldShowMemoryChip } from '../memory/memoryChipLabel';
import type { MemoryMeta, Message } from '../../pages/chat/types';

interface MessageListProps {
  messages: Message[];
  loading: boolean;
  sending: boolean;
  endRef: React.RefObject<HTMLDivElement | null>;
  memoryByAssistantId: Record<string, MemoryMeta>;
  selectedMemoryId: string | null;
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
  selectedMemoryId,
  selectedMemory,
  memoryPanelOpen,
  onToggleMemory,
}: MessageListProps) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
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
          messages.map((msg) => {
            const memory = memoryByAssistantId[msg.id];
            const showChip =
              msg.role === 'assistant' && shouldShowMemoryChip(memory);

            return (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[min(100%,36rem)] rounded-2xl px-4 py-2.5 ${
                    msg.role === 'user'
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'border border-teal-100 bg-white text-gray-800 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="markdown">
                      {msg.content ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      ) : null}
                      {sending && msg.id.startsWith('temp-assistant-') && (
                        <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-teal-700 align-text-bottom dark:bg-teal-300" />
                      )}
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                  <div
                    className={`mt-1 flex items-center gap-2 ${
                      showChip ? 'justify-between' : 'justify-end'
                    }`}
                  >
                    {showChip && memory ? (
                      <MemoryChip
                        memory={memory}
                        active={
                          memoryPanelOpen &&
                          (selectedMemoryId === msg.id ||
                            selectedMemory === memory)
                        }
                        onClick={(event) =>
                          onToggleMemory(msg.id, event.currentTarget)
                        }
                      />
                    ) : null}
                    <div
                      className={`text-xs ${
                        msg.role === 'user'
                          ? 'text-teal-100'
                          : 'text-gray-400 dark:text-teal-400/70'
                      }`}
                    >
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
