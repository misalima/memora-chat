import { ConfigService } from '@nestjs/config';
import { LlmService } from './llm.service';
import { LlmError } from './llm-error';

function mockConfig(apiKey: string) {
  return {
    get: (key: string, fallback?: string) =>
      key === 'LLM_API_KEY' ? apiKey : fallback,
  } as unknown as ConfigService;
}

const emptyContext = {
  summary: null,
  relevantMessages: [],
  recentMessages: [],
  userMemories: [],
};

describe('LlmService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('answers from mock mode without calling the network', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    const service = new LlmService(mockConfig(''));

    jest.spyOn(Math, 'random').mockReturnValue(0);
    const text = await service.generateResponse(
      'qual o seu nome',
      emptyContext,
    );

    expect(text).toContain('qual o seu nome');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws LlmError on timeout', async () => {
    const timeout = new Error('The operation was aborted');
    timeout.name = 'TimeoutError';
    global.fetch = jest.fn().mockRejectedValue(timeout);
    const service = new LlmService(mockConfig('k'));

    await expect(
      service.generateResponse('oi', emptyContext),
    ).rejects.toMatchObject({ name: 'LlmError', code: 'timeout' });
  });

  it('throws LlmError on provider failure', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve('upstream exploded'),
    });
    const service = new LlmService(mockConfig('k'));

    await expect(
      service.generateResponse('oi', emptyContext),
    ).rejects.toBeInstanceOf(LlmError);
    await expect(
      service.generateResponse('oi', emptyContext),
    ).rejects.toMatchObject({ code: 'provider_error' });
  });

  it('returns null for summaries in mock mode', async () => {
    const service = new LlmService(mockConfig(''));
    await expect(service.generateSummary(['Usuário: oi'])).resolves.toBeNull();
  });

  it('returns null when summary generation fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network'));
    const service = new LlmService(mockConfig('k'));
    await expect(service.generateSummary(['Usuário: oi'])).resolves.toBeNull();
  });
});
