import { ConfigService } from '@nestjs/config';
import { LlmService } from './llm.service';

describe('LlmService', () => {
  it('answers from mock mode without calling the network', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    const service = new LlmService({
      get: (key: string, fallback?: string) =>
        key === 'LLM_API_KEY' ? '' : fallback,
    } as unknown as ConfigService);

    jest.spyOn(Math, 'random').mockReturnValue(0);
    const text = await service.generateResponse('qual o seu nome', {
      summary: null,
      relevantMessages: [],
      recentMessages: [],
    });

    expect(text).toContain('qual o seu nome');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
