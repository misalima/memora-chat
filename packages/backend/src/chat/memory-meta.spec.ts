import { buildMemoryMeta } from './memory-meta';

describe('buildMemoryMeta', () => {
  it('truncates snippets and summary previews, and rounds similarity', () => {
    const meta = buildMemoryMeta('conv-1', 'user-msg', {
      summary: `${'resumo '.repeat(50)}fim`,
      recentMessages: [
        { id: 'm1', role: 'user', content: 'oi' },
        { id: 'm2', role: 'assistant', content: 'olá' },
      ],
      relevantMessages: [
        {
          messageId: 'old-1',
          role: 'user',
          content: `${'trecho '.repeat(40)}final`,
          similarity: 0.8424,
          createdAt: new Date('2026-12-20T18:03:11.000Z'),
        },
      ],
    });

    expect(meta.shortTermCount).toBe(2);
    expect(meta.summaryUsed).toBe(true);
    expect(meta.summaryPreview).toHaveLength(280);
    expect(meta.summaryPreview?.endsWith('…')).toBe(true);
    expect(meta.excerpts).toHaveLength(1);
    expect(meta.excerpts[0]).toMatchObject({
      id: 'old-1',
      role: 'user',
      similarity: 0.842,
      createdAt: '2026-12-20T18:03:11.000Z',
    });
    expect(meta.excerpts[0].snippet.endsWith('…')).toBe(true);
    expect(meta.excerpts[0].snippet.length).toBeLessThanOrEqual(220);
  });

  it('returns a null summary preview when there is no summary', () => {
    const meta = buildMemoryMeta('conv-1', 'user-msg', {
      summary: null,
      recentMessages: [],
      relevantMessages: [],
    });

    expect(meta.summaryUsed).toBe(false);
    expect(meta.summaryPreview).toBeNull();
    expect(meta.excerpts).toEqual([]);
  });
});
