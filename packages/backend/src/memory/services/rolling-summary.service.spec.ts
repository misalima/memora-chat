import { ConfigService } from '@nestjs/config';
import { RollingSummaryService, summaryInput } from './rolling-summary.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';

describe('summaryInput', () => {
  it('returns only the new lines when there is no previous summary', () => {
    expect(summaryInput(null, ['a', 'b'])).toEqual(['a', 'b']);
    expect(summaryInput(undefined, ['a'])).toEqual(['a']);
  });

  it('prefixes the previous summary so older history is kept', () => {
    expect(summaryInput('falou de gatos', ['Usuário: oi'])).toEqual([
      'Resumo anterior:\nfalou de gatos',
      'Usuário: oi',
    ]);
  });
});

function setup(threshold = 2) {
  const prisma = {
    conversationSummary: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    message: {
      count: jest.fn().mockResolvedValue(3),
      findMany: jest.fn().mockResolvedValue([
        { role: 'user', content: 'oi' },
        { role: 'assistant', content: 'olá' },
        { role: 'user', content: 'tudo bem?' },
      ]),
    },
  };
  const llm = {
    generateSummary: jest.fn().mockResolvedValue('resumo da conversa'),
  };
  const config = {
    get: (key: string) =>
      key === 'MEMORY_SUMMARY_THRESHOLD' ? threshold : undefined,
  };
  const service = new RollingSummaryService(
    prisma as unknown as PrismaService,
    llm as unknown as LlmService,
    config as unknown as ConfigService,
  );
  return { service, prisma, llm };
}

describe('RollingSummaryService.checkAndSummarize', () => {
  it('does not save a summary when generateSummary returns null', async () => {
    const { service, prisma, llm } = setup();
    llm.generateSummary.mockResolvedValue(null);

    await service.checkAndSummarize('conv-1');

    expect(llm.generateSummary).toHaveBeenCalled();
    expect(prisma.conversationSummary.create).not.toHaveBeenCalled();
  });

  it('saves a summary with messagesIncluded equal to the total', async () => {
    const { service, prisma } = setup();

    await service.checkAndSummarize('conv-1');

    expect(prisma.conversationSummary.create).toHaveBeenCalledWith({
      data: {
        conversationId: 'conv-1',
        summary: 'resumo da conversa',
        messagesIncluded: 3,
      },
    });
  });

  it('does not call generateSummary below the threshold', async () => {
    const { service, prisma, llm } = setup(20);
    prisma.message.count.mockResolvedValue(3);

    await service.checkAndSummarize('conv-1');

    expect(llm.generateSummary).not.toHaveBeenCalled();
    expect(prisma.conversationSummary.create).not.toHaveBeenCalled();
  });

  it('runs at most one summary at a time for the same conversation', async () => {
    const { service, prisma, llm } = setup();
    let release: (value: string) => void = () => undefined;
    llm.generateSummary.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          release = resolve;
        }),
    );

    const first = service.checkAndSummarize('conv-1');
    for (
      let i = 0;
      i < 10 && llm.generateSummary.mock.calls.length === 0;
      i++
    ) {
      await Promise.resolve();
    }
    const second = service.checkAndSummarize('conv-1');
    await second;

    expect(llm.generateSummary).toHaveBeenCalledTimes(1);
    release('resumo da conversa');
    await first;
    expect(prisma.conversationSummary.create).toHaveBeenCalledTimes(1);

    llm.generateSummary.mockResolvedValue('outro resumo');
    await service.checkAndSummarize('conv-1');
    expect(llm.generateSummary).toHaveBeenCalledTimes(2);
  });
});
