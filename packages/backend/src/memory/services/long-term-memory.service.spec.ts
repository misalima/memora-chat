import { ConfigService } from '@nestjs/config';
import { LongTermMemoryService } from './long-term-memory.service';
import { EmbeddingService } from './embedding.service';
import { VectorStoreService } from './vector-store.service';

function setup() {
  const embedding = {
    generateEmbedding: jest.fn().mockResolvedValue([0.1, 0.2]),
  };
  const vectorStore = { searchSimilar: jest.fn() };
  const config = {
    get: () => undefined,
  };
  const service = new LongTermMemoryService(
    embedding as unknown as EmbeddingService,
    vectorStore as unknown as VectorStoreService,
    config as unknown as ConfigService,
  );
  return { service, embedding, vectorStore };
}

const row = (similarity: number, content: string) => ({
  id: content,
  messageId: content,
  content,
  role: 'user',
  similarity,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
});

describe('LongTermMemoryService', () => {
  it('keeps only matches at or above the similarity threshold', async () => {
    const { service, embedding, vectorStore } = setup();
    vectorStore.searchSimilar.mockResolvedValue([
      row(0.8, 'gatos'),
      row(0.49, 'clima'),
    ]);

    const relevant = await service.retrieveRelevantContext('felinos', 'conv-1');

    expect(embedding.generateEmbedding).toHaveBeenCalledWith('felinos');
    expect(vectorStore.searchSimilar).toHaveBeenCalledWith(
      [0.1, 0.2],
      'conv-1',
      5,
      expect.objectContaining({ shortTermLimit: 10 }),
    );
    expect(relevant).toEqual([
      {
        messageId: 'gatos',
        content: 'gatos',
        role: 'user',
        similarity: 0.8,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
  });

  it('forwards excludeMessageId to the vector search', async () => {
    const { service, vectorStore } = setup();
    vectorStore.searchSimilar.mockResolvedValue([]);

    await service.retrieveRelevantContext('felinos', 'conv-1', 'msg-current');

    expect(vectorStore.searchSimilar).toHaveBeenCalledWith(
      [0.1, 0.2],
      'conv-1',
      5,
      expect.objectContaining({
        excludeMessageId: 'msg-current',
        shortTermLimit: 10,
      }),
    );
  });

  it('returns no excerpts when the query embedding fails', async () => {
    const { service, embedding, vectorStore } = setup();
    embedding.generateEmbedding.mockRejectedValue(new Error('gemini down'));

    await expect(
      service.retrieveRelevantContext('felinos', 'conv-1'),
    ).resolves.toEqual([]);
    expect(vectorStore.searchSimilar).not.toHaveBeenCalled();
  });
});
