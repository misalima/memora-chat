export type MessageRole = 'user' | 'assistant';

export function toMessageRole(role: string): MessageRole {
  return role === 'user' ? 'user' : 'assistant';
}
