import { useEffect, useState } from 'react';
import { useChatStream } from './useChatStream';
import { useConversations } from './useConversations';
import { useDeleteConversation } from './useDeleteConversation';

export function useChatSession(
  onAssistantIdRemap?: (from: string, to: string) => void,
) {
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const conversationsState = useConversations((message) => {
    setErrorMessage(message);
  });

  const stream = useChatStream({
    currentConversation: conversationsState.currentConversation,
    currentConversationRef: conversationsState.currentConversationRef,
    messagesCache: conversationsState.messagesCache,
    setMessagesCache: conversationsState.setMessagesCache,
    setCurrentConversation: conversationsState.setCurrentConversation,
    setConversations: conversationsState.setConversations,
    seenConversationIdsRef: conversationsState.seenConversationIdsRef,
    markConversationFresh: conversationsState.markConversationFresh,
    loadConversations: async () => {
      setLoading(true);
      try {
        await conversationsState.loadConversations();
      } finally {
        setLoading(false);
      }
    },
    setErrorMessage,
    setLoading,
    onAssistantIdRemap,
  });

  const deletion = useDeleteConversation({
    conversations: conversationsState.conversations,
    currentConversation: conversationsState.currentConversation,
    seenConversationIdsRef: conversationsState.seenConversationIdsRef,
    setFreshConversationIds: conversationsState.setFreshConversationIds,
    setMessagesCache: conversationsState.setMessagesCache,
    setConversations: conversationsState.setConversations,
    setCurrentConversation: conversationsState.setCurrentConversation,
    setMessages: stream.setMessages,
  });

  useEffect(() => {
    const id = window.setTimeout(() => {
      setLoading(true);
      void conversationsState.loadConversations().finally(() => {
        setLoading(false);
      });
    }, 0);
    return () => window.clearTimeout(id);
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewConversation = () => {
    conversationsState.handleNewConversation(() => stream.setMessages([]));
    setSidebarOpen(false);
  };

  const clearAllConversationsLocal = () => {
    conversationsState.clearAllLocal();
    stream.setMessages([]);
    setSidebarOpen(false);
  };

  const openConversation = (id: string) => {
    if (id === conversationsState.currentConversation) {
      setSidebarOpen(false);
      return;
    }
    stream.prepareOpenConversation();
    conversationsState.openConversation(id, (cached) => {
      stream.setMessages(cached ?? []);
    });
    setSidebarOpen(false);
  };

  const dismissError = () => setErrorMessage(null);

  return {
    conversations: conversationsState.conversations,
    currentConversation: conversationsState.currentConversation,
    messages: stream.messages,
    memoryByAssistantId: stream.memoryByAssistantId,
    inputMessage: stream.inputMessage,
    setInputMessage: stream.setInputMessage,
    loading,
    sending: stream.sending,
    sidebarOpen,
    setSidebarOpen,
    deleteTarget: deletion.deleteTarget,
    deleting: deletion.deleting,
    deleteError: deletion.deleteError,
    freshConversationIds: conversationsState.freshConversationIds,
    messagesEndRef: stream.messagesEndRef,
    scrollContainerRef: stream.scrollContainerRef,
    handleScroll: stream.handleScroll,
    loadingOlder: stream.loadingOlder,
    hasMore: stream.hasMore,
    loadOlderMessages: stream.loadOlderMessages,
    inputRef: stream.inputRef,
    resizeInput: stream.resizeInput,
    handleSendMessage: stream.handleSendMessage,
    stopGeneration: stream.stopGeneration,
    handleNewConversation,
    clearAllConversationsLocal,
    openConversation,
    askDeleteConversation: deletion.askDeleteConversation,
    closeDeleteModal: deletion.closeDeleteModal,
    confirmDeleteConversation: deletion.confirmDeleteConversation,
    clearFresh: conversationsState.clearFresh,
    conversationTitle: conversationsState.conversationTitle,
    errorMessage,
    dismissError,
  };
}
