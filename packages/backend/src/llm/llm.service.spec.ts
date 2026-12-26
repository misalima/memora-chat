import { ConfigService } from '@nestjs/config';
import { LlmService, envPositiveInt } from './llm.service';
import { LlmError } from './llm-error';

function mockConfig(
  values: Record<string, string | undefined> = {},
): ConfigService {
  return {
    get: (key: string, fallback?: string) =>
      key in values ? values[key] : fallback,
  } as unknown as ConfigService;
}

const emptyContext = {
  summary: null,
  relevantMessages: [],
  recentMessages: [],
  userMemories: [],
  customInstructions: null,
};

function okCompletion(content = 'olá') {
  return {
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({
        choices: [{ message: { content } }],
      }),
    text: () => Promise.resolve(''),
  };
}

describe('envPositiveInt', () => {
  it('falls back when missing or not a positive integer', () => {
    expect(envPositiveInt(mockConfig({}), 'LLM_MAX_TOKENS', 4096)).toBe(4096);
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: '' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(4096);
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: 'abc' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(4096);
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: '0' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(4096);
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: '-10' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(4096);
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: '12.5' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(4096);
  });

  it('parses a positive integer', () => {
    expect(
      envPositiveInt(
        mockConfig({ LLM_MAX_TOKENS: '2048' }),
        'LLM_MAX_TOKENS',
        4096,
      ),
    ).toBe(2048);
  });
});

describe('LlmService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('answers from mock mode without calling the network', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    const service = new LlmService(mockConfig({ LLM_API_KEY: '' }));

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
    const service = new LlmService(mockConfig({ LLM_API_KEY: 'k' }));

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
    const service = new LlmService(mockConfig({ LLM_API_KEY: 'k' }));

    await expect(
      service.generateResponse('oi', emptyContext),
    ).rejects.toBeInstanceOf(LlmError);
    await expect(
      service.generateResponse('oi', emptyContext),
    ).rejects.toMatchObject({ code: 'provider_error' });
  });

  it('returns null for summaries in mock mode', async () => {
    const service = new LlmService(mockConfig({ LLM_API_KEY: '' }));
    await expect(service.generateSummary(['Usuário: oi'])).resolves.toBeNull();
  });

  it('returns null when summary generation fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network'));
    const service = new LlmService(mockConfig({ LLM_API_KEY: 'k' }));
    await expect(service.generateSummary(['Usuário: oi'])).resolves.toBeNull();
  });

  it('uses default max_tokens 4096 for chat completions', async () => {
    const fetchMock = jest.fn().mockResolvedValue(okCompletion());
    global.fetch = fetchMock;
    const service = new LlmService(mockConfig({ LLM_API_KEY: 'k' }));

    await service.generateResponse('oi', emptyContext);

    const body = JSON.parse(
      (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string,
    ) as { max_tokens: number };
    expect(body.max_tokens).toBe(4096);
  });

  it('honors LLM_MAX_TOKENS for generateResponse and streamResponse', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(okCompletion())
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        body: {
          getReader: () => {
            let done = false;
            return {
              read: () => {
                if (done) {
                  return Promise.resolve({
                    done: true as const,
                    value: undefined,
                  });
                }
                done = true;
                return Promise.resolve({
                  done: false as const,
                  value: new TextEncoder().encode(
                    'data: {"choices":[{"delta":{"content":"oi"}}]}\n\ndata: [DONE]\n\n',
                  ),
                });
              },
              releaseLock: () => undefined,
            };
          },
        },
      });
    global.fetch = fetchMock;
    const service = new LlmService(
      mockConfig({ LLM_API_KEY: 'k', LLM_MAX_TOKENS: '2048' }),
    );

    await service.generateResponse('oi', emptyContext);
    const chunks: string[] = [];
    for await (const chunk of service.streamResponse('oi', emptyContext)) {
      chunks.push(chunk);
    }

    const generateBody = JSON.parse(
      (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string,
    ) as { max_tokens: number };
    const streamBody = JSON.parse(
      (fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string,
    ) as { max_tokens: number };
    expect(generateBody.max_tokens).toBe(2048);
    expect(streamBody.max_tokens).toBe(2048);
    expect(chunks.join('')).toContain('oi');
  });
});
