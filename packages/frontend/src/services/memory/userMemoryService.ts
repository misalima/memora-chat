import api from '../api';
import type { UserMemoryCategory } from '../../pages/chat/types';

export interface SavedMemory {
  id: string;
  content: string;
  category: UserMemoryCategory;
  sourceConversationId: string | null;
  sourceConversationTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export const listMemories = async (): Promise<{
  memories: SavedMemory[];
  total: number;
}> => (await api.get('/api/memories')).data;

export const updateMemory = async (
  id: string,
  data: { content?: string; category?: UserMemoryCategory },
): Promise<SavedMemory> => (await api.patch(`/api/memories/${id}`, data)).data;

export const deleteMemory = async (id: string): Promise<void> => {
  await api.delete(`/api/memories/${id}`);
};

export const clearMemories = async (): Promise<{ deleted: number }> =>
  (await api.delete('/api/memories')).data;
