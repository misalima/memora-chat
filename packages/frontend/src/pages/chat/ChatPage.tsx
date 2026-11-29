import { getCurrentUser } from '../../services/auth/authService';
import { ChatComposer } from '../../components/chat/ChatComposer';
import { ConversationSidebar } from '../../components/chat/ConversationSidebar';
import { DeleteConversationDialog } from '../../components/chat/DeleteConversationDialog';
import { MessageList } from '../../components/chat/MessageList';
import { useChatSession } from './useChatSession';

const ChatPage: React.FC = () => {
    const user = getCurrentUser();
    const chat = useChatSession();

    return (
        <div className="relative flex h-screen bg-teal-50/40 dark:bg-[#020808]">
            <ConversationSidebar
                open={chat.sidebarOpen}
                firstName={user?.firstName}
                loading={chat.loading}
                conversations={chat.conversations}
                currentConversationId={chat.currentConversation}
                freshIds={chat.freshConversationIds}
                onClose={() => chat.setSidebarOpen(false)}
                onNew={chat.handleNewConversation}
                onOpen={chat.openConversation}
                onAskDelete={chat.askDeleteConversation}
                onFreshEnd={chat.clearFresh}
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
                    sending={chat.sending}
                    endRef={chat.messagesEndRef}
                />

                <ChatComposer
                    value={chat.inputMessage}
                    sending={chat.sending}
                    inputRef={chat.inputRef}
                    onChange={chat.setInputMessage}
                    onResize={chat.resizeInput}
                    onSubmit={chat.handleSendMessage}
                />
            </div>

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
