import {
  useEffect,
  useState,
  type Dispatch,
  type MouseEvent,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { deleteConversation } from '../../services/chat/chatService';
import type { MessagesCache } from './messagesCache';
import type { Conversation, Message } from './types';

interface UseDeleteConversationArgs {
  conversations: Conversation[];
  currentConversation: string | null;
  seenConversationIdsRef: MutableRefObject<Set<string>>;
  setFreshConversationIds: Dispatch<SetStateAction<Set<string>>>;
  setMessagesCache: Dispatch<SetStateAction<MessagesCache>>;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  setCurrentConversation: Dispatch<SetStateAction<string | null>>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
}

export function useDeleteConversation({
  conversations,
  currentConversation,
  seenConversationIdsRef,
  setFreshConversationIds,
  setMessagesCache,
  setConversations,
  setCurrentConversation,
  setMessages,
}: UseDeleteConversationArgs) {
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!deleteTarget || deleting) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDeleteTarget(null);
        setDeleteError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const askDeleteConversation = (event: MouseEvent, conversationId: string) => {
    event.stopPropagation();
    const title =
      conversations.find((c) => c.id === conversationId)?.title ||
      'Nova conversa';
    setDeleteError('');
    setDeleteTarget({ id: conversationId, title });
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const confirmDeleteConversation = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    const conversationId = deleteTarget.id;

    try {
      await deleteConversation(conversationId);
      seenConversationIdsRef.current.delete(conversationId);
      setFreshConversationIds((prev) => {
        const next = new Set(prev);
        next.delete(conversationId);
        return next;
      });
      setMessagesCache((prev) => {
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (currentConversation === conversationId) {
        setCurrentConversation(null);
        setMessages([]);
      }
      setDeleteTarget(null);
    } catch (error) {
      console.error('Error deleting conversation:', error);
      setDeleteError('Não foi possível excluir a conversa.');
    } finally {
      setDeleting(false);
    }
  };

  return {
    deleteTarget,
    deleting,
    deleteError,
    askDeleteConversation,
    closeDeleteModal,
    confirmDeleteConversation,
  };
}
