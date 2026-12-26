import {
  buildMessages,
  buildUserMemoryBlock,
  formatRoleLine,
  USER_MEMORY_HEADER,
  USER_MEMORY_INSTRUCTIONS,
} from './prompts';

describe('buildMessages', () => {
  it('orders system, user facts, summary, RAG excerpts, recent messages, then the current query', () => {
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
      userMemories: [
        {
          id: 'um-1',
          content: 'Trabalha com NestJS',
          category: 'profile',
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      customInstructions: null,
    });

    expect(messages.map((message) => message.role)).toEqual([
      'system',
      'system',
      'system',
      'system',
      'user',
      'assistant',
      'user',
    ]);
    expect(messages[0].content).toContain('Você é o Memora');
    expect(messages[1].content).toContain(USER_MEMORY_HEADER);
    expect(messages[1].content).toContain('[perfil] Trabalha com NestJS');
    expect(messages[1].content).toContain(USER_MEMORY_INSTRUCTIONS);
    expect(messages[2].content).toContain('falou de gatos');
    expect(messages[3].content).toContain('gosto de felinos');
    expect(messages[4]).toEqual({ role: 'user', content: 'oi' });
    expect(messages[5]).toEqual({ role: 'assistant', content: 'olá' });
    expect(messages[6]).toEqual({ role: 'user', content: 'pergunta atual' });
  });

  it('skips the user memory block when there are no facts', () => {
    const messages = buildMessages('oi', {
      summary: null,
      relevantMessages: [],
      recentMessages: [],
      userMemories: [],
      customInstructions: null,
    });

    expect(messages).toHaveLength(2);
    expect(messages[0].content).toContain('Você é o Memora');
    expect(messages[1]).toEqual({ role: 'user', content: 'oi' });
  });

  it('injects custom instructions right after the system prompt', () => {
    const messages = buildMessages('oi', {
      summary: null,
      relevantMessages: [],
      recentMessages: [],
      userMemories: [],
      customInstructions: 'Prefiro respostas curtas em português.',
    });

    expect(messages[0].content).toContain('Você é o Memora');
    expect(messages[1].content).toContain(
      'Instruções personalizadas do usuário:',
    );
    expect(messages[1].content).toContain(
      'Prefiro respostas curtas em português.',
    );
    expect(messages[2]).toEqual({ role: 'user', content: 'oi' });
  });
});

describe('buildUserMemoryBlock', () => {
  it('labels categories in Portuguese', () => {
    const block = buildUserMemoryBlock([
      {
        id: '1',
        content: 'Prefere respostas curtas',
        category: 'preference',
        updatedAt: new Date(),
      },
      {
        id: '2',
        content: 'Está construindo o EduNex',
        category: 'project',
        updatedAt: new Date(),
      },
    ]);

    expect(block).toContain('[preferência] Prefere respostas curtas');
    expect(block).toContain('[projeto] Está construindo o EduNex');
    expect(block).toContain(USER_MEMORY_INSTRUCTIONS);
  });
});

describe('formatRoleLine', () => {
  it('labels user and assistant lines in Portuguese', () => {
    expect(formatRoleLine('user', 'oi')).toBe('Usuário: oi');
    expect(formatRoleLine('assistant', 'olá')).toBe('Assistente: olá');
  });
});
