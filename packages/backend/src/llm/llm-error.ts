export type LlmErrorCode = 'timeout' | 'provider_error' | 'empty';

export class LlmError extends Error {
  constructor(
    readonly code: LlmErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

/** Safe client-facing messages. Never include the provider response body. */
export const LLM_ERROR_MESSAGES: Record<LlmErrorCode, string> = {
  timeout:
    'A IA está demorando para responder. Tente novamente em alguns instantes.',
  provider_error:
    'Desculpe, estou com problemas técnicos. Tente novamente mais tarde.',
  empty: 'Desculpe, não consegui gerar uma resposta.',
};
