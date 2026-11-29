import { ConfigService } from '@nestjs/config';
import { deltaFromSseData, inferenceConfig, inferencePost } from './inference';

describe('inference', () => {
  afterEach(() => jest.restoreAllMocks());

  it('stays in mock mode when the key is missing or the old GitHub placeholder', () => {
    const missing = { get: () => undefined } as unknown as ConfigService;
    expect(inferenceConfig(missing).enabled).toBe(false);

    const placeholder = {
      get: (key: string) =>
        key === 'LLM_API_KEY' ? 'seu_token_do_github' : undefined,
    } as unknown as ConfigService;
    expect(inferenceConfig(placeholder).enabled).toBe(false);
  });

  it('posts to the configured base URL and returns the JSON body', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'ok' } }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const body = await inferencePost(
      { baseUrl: 'https://example.test/v1', apiKey: 'k', enabled: true },
      '/chat/completions',
      { model: 'gpt-4.1-mini' },
      1000,
    );

    expect(body).toEqual({ choices: [{ message: { content: 'ok' } }] });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.test/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer k' }),
      }),
    );
  });

  it('reads content deltas from SSE data lines', () => {
    expect(deltaFromSseData('[DONE]')).toBeNull();
    expect(deltaFromSseData('{"choices":[{"delta":{"content":"Oi"}}]}')).toBe(
      'Oi',
    );
    expect(deltaFromSseData('not-json')).toBeNull();
  });

  it('maps an aborted request to TIMEOUT', async () => {
    const timeout = new Error('The operation was aborted');
    timeout.name = 'TimeoutError';
    global.fetch = jest
      .fn()
      .mockRejectedValue(timeout) as unknown as typeof fetch;

    await expect(
      inferencePost(
        { baseUrl: 'https://example.test/v1', apiKey: 'k', enabled: true },
        '/embeddings',
        {},
        1000,
      ),
    ).rejects.toThrow('TIMEOUT');
  });
});
