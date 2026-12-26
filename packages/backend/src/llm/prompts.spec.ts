import { buildMessages, formatRoleLine } from './prompts';

describe('buildMessages', () => {
  it('orders system, summary, RAG excerpts, recent messages, then the current query', () => {
    const messages = buildMessages('pergunta atual', {
      summary: 'falou de gatos',
      relevantMessages: [
        {
          messageId: 'old-1',
          content: 'gosto de felinos',
          role: 'user',
          similarity: 0.9,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      recentMessages: [
        { id: 'm1', role: 'user', content: 'oi' },
        { id: 'm2', role: 'assistant', content: 'olá' },
      ],
    });

    expect(messages.map((message) => message.role)).toEqual([
      'system',
      'system',
      'system',
      'user',
      'assistant',
      'user',
    ]);
    expect(messages[0].content).toContain('Você é o Memora');
    expect(messages[1].content).toContain('falou de gatos');
    expect(messages[2].content).toContain('gosto de felinos');
    expect(messages[3]).toEqual({ role: 'user', content: 'oi' });
    expect(messages[4]).toEqual({ role: 'assistant', content: 'olá' });
    expect(messages[5]).toEqual({ role: 'user', content: 'pergunta atual' });
  });
});

describe('formatRoleLine', () => {
  it('labels user and assistant lines in Portuguese', () => {
    expect(formatRoleLine('user', 'oi')).toBe('Usuário: oi');
    expect(formatRoleLine('assistant', 'olá')).toBe('Assistente: olá');
  });
});
