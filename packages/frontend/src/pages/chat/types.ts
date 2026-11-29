export interface Message {
    id: string;
    role: string;
    content: string;
    createdAt: string;
}

export interface Conversation {
    id: string;
    title: string;
    lastMessage: string | null;
}
