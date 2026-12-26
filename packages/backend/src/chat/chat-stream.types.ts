import { NotFoundException } from '@nestjs/common';
import { InferenceError } from 'src/llm/inference';
import { LlmError, LLM_ERROR_MESSAGES } from 'src/llm/llm-error';
import type { MemoryMeta } from './memory-meta';

export type ChatStreamErrorCode =
  'timeout' | 'provider_error' | 'empty' | 'not_found' | 'internal';

export type ChatStreamEvent =
  | {
      event: 'conversationReady';
      data: { conversationId: string; userMessageId: string };
    }
  | { event: 'memory'; data: MemoryMeta }
  | { event: 'token'; data: { t: string } }
  | {
      event: 'done';
      data: {
        id: string;
        content: string;
        conversationId: string;
        createdAt: Date;
        partial?: true;
      };
    }
  | {
      event: 'titleUpdated';
      data: { conversationId: string; title: string };
    }
  | {
      event: 'error';
      data: {
        code: ChatStreamErrorCode;
        message: string;
      };
    };

export function toPublicStreamError(error: unknown): {
  code: ChatStreamErrorCode;
  message: string;
} {
  if (error instanceof NotFoundException) {
    return { code: 'not_found', message: 'Conversa não encontrada' };
  }
  if (error instanceof LlmError) {
    return { code: error.code, message: LLM_ERROR_MESSAGES[error.code] };
  }
  return {
    code: 'internal',
    message: 'Não foi possível gerar a resposta. Tente novamente.',
  };
}

export function describeError(error: unknown): string {
  if (error instanceof InferenceError) {
    return `InferenceError status=${error.status} body=${error.body}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
