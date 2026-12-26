import {
  normalizeFact,
  parseMemoryOperations,
} from './parse-memory-operations';

const knownIds = new Set(['mem-1', 'mem-2']);

describe('parseMemoryOperations', () => {
  it('parses plain JSON with an operations array', () => {
    const ops = parseMemoryOperations(
      JSON.stringify({
        operations: [
          {
            action: 'add',
            content: 'Trabalha com NestJS',
            category: 'profile',
          },
        ],
      }),
      knownIds,
    );

    expect(ops).toEqual([
      {
        action: 'add',
        content: 'Trabalha com NestJS',
        category: 'profile',
      },
    ]);
  });

  it('parses JSON inside a markdown fence', () => {
    const ops = parseMemoryOperations(
      '```json\n{"operations":[{"action":"delete","targetId":"mem-1"}]}\n```',
      knownIds,
    );
    expect(ops).toEqual([{ action: 'delete', targetId: 'mem-1' }]);
  });

  it('extracts JSON when surrounded by prose', () => {
    const ops = parseMemoryOperations(
      'Aqui está o resultado: {"operations":[{"action":"update","targetId":"mem-2","content":"Usa Go"}]} fim',
      knownIds,
    );
    expect(ops).toEqual([
      { action: 'update', targetId: 'mem-2', content: 'Usa Go' },
    ]);
  });

  it('accepts a bare operations array', () => {
    const ops = parseMemoryOperations(
      '[{"action":"add","content":"Mora em Maceió","category":"context"}]',
      knownIds,
    );
    expect(ops).toEqual([
      {
        action: 'add',
        content: 'Mora em Maceió',
        category: 'context',
      },
    ]);
  });

  it('returns an empty list for null, empty, or invalid JSON', () => {
    expect(parseMemoryOperations(null, knownIds)).toEqual([]);
    expect(parseMemoryOperations('   ', knownIds)).toEqual([]);
    expect(parseMemoryOperations('not json', knownIds)).toEqual([]);
  });

  it('defaults invalid categories to context and drops unknown target ids', () => {
    const ops = parseMemoryOperations(
      JSON.stringify({
        operations: [
          { action: 'add', content: 'Fato', category: 'unknown' },
          { action: 'delete', targetId: 'other' },
          { action: 'update', targetId: 'mem-1', content: 'Atualizado' },
        ],
      }),
      knownIds,
    );

    expect(ops).toEqual([
      { action: 'add', content: 'Fato', category: 'context' },
      {
        action: 'update',
        targetId: 'mem-1',
        content: 'Atualizado',
      },
    ]);
  });

  it('caps at 3 operations and truncates long content', () => {
    const long = 'x'.repeat(300);
    const ops = parseMemoryOperations(
      JSON.stringify({
        operations: [
          { action: 'add', content: 'um', category: 'profile' },
          { action: 'add', content: 'dois', category: 'profile' },
          { action: 'add', content: long, category: 'profile' },
          { action: 'add', content: 'quatro', category: 'profile' },
        ],
      }),
      knownIds,
    );

    expect(ops).toHaveLength(3);
    expect(ops[2]).toMatchObject({
      action: 'add',
      content: 'x'.repeat(240),
    });
  });

  it('dedupes repeated operations', () => {
    const ops = parseMemoryOperations(
      JSON.stringify({
        operations: [
          { action: 'delete', targetId: 'mem-1' },
          { action: 'delete', targetId: 'mem-1' },
          {
            action: 'add',
            content: 'Prefere respostas curtas.',
            category: 'preference',
          },
          {
            action: 'add',
            content: 'prefere respostas curtas',
            category: 'preference',
          },
        ],
      }),
      knownIds,
    );

    expect(ops).toEqual([
      { action: 'delete', targetId: 'mem-1' },
      {
        action: 'add',
        content: 'Prefere respostas curtas.',
        category: 'preference',
      },
    ]);
  });
});

describe('normalizeFact', () => {
  it('lowercases, strips accents and punctuation', () => {
    expect(normalizeFact('Prefere respostas curtas.')).toBe(
      'prefere respostas curtas',
    );
    expect(normalizeFact('Está em Maceió!')).toBe('esta em maceio');
  });
});
