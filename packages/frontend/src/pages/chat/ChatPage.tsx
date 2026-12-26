import { useEffect, useRef, useState } from 'react';
import {
  getCurrentUser,
  type AuthUser,
} from '../../services/auth/authService';
import { fetchCurrentUser } from '../../services/users/userService';
import { ChatComposer } from '../../components/chat/ChatComposer';
import { ConversationSidebar } from '../../components/chat/ConversationSidebar';
import { DeleteConversationDialog } from '../../components/chat/DeleteConversationDialog';
import { ErrorBanner } from '../../components/chat/ErrorBanner';
import { MessageList } from '../../components/chat/MessageList';
import { MemoryPanel } from '../../components/memory/MemoryPanel';
import { SettingsModal } from '../../components/settings/SettingsModal';
import type { SettingsTab } from '../../components/settings/settingsTypes';
import { useDictationLang } from '../../hooks/useDictationLang';
import { useTheme } from '../../hooks/useTheme';
import { useChatSession } from './useChatSession';
import { useMemoryPanel } from './useMemoryPanel';
import { useUserMemories } from './useUserMemories';

const ChatPage: React.FC = () => {
  const [user, setUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('geral');
  const { preference, setPreference } = useTheme();
  const { lang: dictationLang, setLang: setDictationLang } = useDictationLang();
  const memoryPanel = useMemoryPanel();
  const userMemories = useUserMemories();
  const chat = useChatSession(memoryPanel.remapAssistantId);
  const selectedMemory = memoryPanel.selectedAssistantId
    ? (chat.memoryByAssistantId[memoryPanel.selectedAssistantId] ?? null)
    : null;
  const previousConversationRef = useRef(chat.currentConversation);

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
    if (tab === 'personalizacao') {
      void userMemories.refresh();
    }
  };

  const pickSuggestion = (text: string) => {
    chat.setInputMessage(text);
    requestAnimationFrame(() => {
      chat.resizeInput();
      chat.inputRef.current?.focus();
    });
  };

  useEffect(() => {
    let cancelled = false;
    void fetchCurrentUser()
      .then((fresh) => {
        if (!cancelled) setUser(fresh);
      })
      .catch(() => {
        // Keep the cached session user if refresh fails.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onUserUpdated = (event: Event) => {
      const detail = (event as CustomEvent<AuthUser>).detail;
      if (detail) setUser(detail);
    };
    window.addEventListener('memora:user-updated', onUserUpdated);
    return () =>
      window.removeEventListener('memora:user-updated', onUserUpdated);
  }, []);

  useEffect(() => {
    const previous = previousConversationRef.current;
    previousConversationRef.current = chat.currentConversation;
    const switchedExisting =
      previous !== null && previous !== chat.currentConversation;
    const startedNew = previous !== null && chat.currentConversation === null;
    if (switchedExisting || startedNew) {
      memoryPanel.close();
    }
    // Close when switching conversations; close is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.currentConversation]);

  useEffect(() => {
    if (
      memoryPanel.open &&
      memoryPanel.selectedAssistantId &&
      !selectedMemory
    ) {
      memoryPanel.close();
    }
    // Drop the panel if its assistant id lost memory metadata.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memoryPanel.open, memoryPanel.selectedAssistantId, selectedMemory]);

  const handleAllConversationsDeleted = () => {
    memoryPanel.close();
    chat.clearAllConversationsLocal();
  };

  return (
    <div className="relative flex h-dvh bg-teal-50/40 dark:bg-[#020808]">
      <ConversationSidebar
        open={chat.sidebarOpen}
        firstName={user?.firstName}
        lastName={user?.lastName}
        email={user?.email}
        loading={chat.loading}
        conversations={chat.conversations}
        currentConversationId={chat.currentConversation}
        freshIds={chat.freshConversationIds}
        onClose={() => chat.setSidebarOpen(false)}
        onNew={chat.handleNewConversation}
        onOpen={chat.openConversation}
        onAskDelete={chat.askDeleteConversation}
        onFreshEnd={chat.clearFresh}
        onOpenSettings={openSettings}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b border-teal-100 bg-white px-3 py-3 md:px-4 dark:border-white/10 dark:bg-[#020808]">
          <button
            type="button"
            onClick={() => chat.setSidebarOpen(true)}
            aria-label="Abrir conversas"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-teal-800 transition hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06] md:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
          <h2 className="font-display min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-teal-900 dark:text-teal-100">
            {chat.conversationTitle}
          </h2>
        </div>

        <MessageList
          messages={chat.messages}
          loading={chat.loading}
          loadingOlder={chat.loadingOlder}
          hasMore={chat.hasMore}
          sending={chat.sending}
          firstName={user?.firstName}
          endRef={chat.messagesEndRef}
          scrollContainerRef={chat.scrollContainerRef}
          onScroll={chat.handleScroll}
          onLoadOlder={chat.loadOlderMessages}
          memoryByAssistantId={chat.memoryByAssistantId}
          selectedAssistantId={memoryPanel.selectedAssistantId}
          memoryPanelOpen={memoryPanel.open}
          onToggleMemory={memoryPanel.toggleFor}
          onPickSuggestion={pickSuggestion}
        />

        {chat.errorMessage && (
          <ErrorBanner
            message={chat.errorMessage}
            onDismiss={chat.dismissError}
          />
        )}

        <ChatComposer
          value={chat.inputMessage}
          sending={chat.sending}
          conversationId={chat.currentConversation}
          inputRef={chat.inputRef}
          onChange={chat.setInputMessage}
          onResize={chat.resizeInput}
          onSubmit={chat.handleSendMessage}
          onStop={chat.stopGeneration}
        />
      </div>

      <MemoryPanel
        memory={selectedMemory}
        open={memoryPanel.open}
        onClose={memoryPanel.close}
        onManageMemories={() => {
          memoryPanel.close();
          openSettings('personalizacao');
        }}
      />

      {user && (
        <SettingsModal
          open={settingsOpen}
          tab={settingsTab}
          onTabChange={(tab) => {
            setSettingsTab(tab);
            if (tab === 'personalizacao') void userMemories.refresh();
          }}
          onClose={() => setSettingsOpen(false)}
          user={user}
          onUserChange={setUser}
          themePreference={preference}
          onThemeChange={setPreference}
          dictationLang={dictationLang}
          onDictationLangChange={setDictationLang}
          memories={userMemories.memories}
          memoriesLoading={userMemories.loading}
          memoriesError={userMemories.error}
          actionError={userMemories.actionError}
          liveMessage={userMemories.liveMessage}
          onClearLiveMessage={userMemories.clearLiveMessage}
          onRetryMemories={() => void userMemories.refresh()}
          onEditMemory={userMemories.edit}
          onDeleteMemory={userMemories.remove}
          onClearMemories={userMemories.clearAll}
          onAllConversationsDeleted={() => {
            setSettingsOpen(false);
            handleAllConversationsDeleted();
          }}
        />
      )}

      {chat.deleteTarget && (
        <DeleteConversationDialog
          title={chat.deleteTarget.title}
          deleting={chat.deleting}
          error={chat.deleteError}
          onClose={chat.closeDeleteModal}
          onConfirm={chat.confirmDeleteConversation}
        />
      )}
    </div>
  );
};

export default ChatPage;
