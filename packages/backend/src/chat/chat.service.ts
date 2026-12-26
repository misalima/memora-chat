import {
  GatewayTimeoutException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SendMessageDto } from './dto/send-message.dto';
import {
  DEFAULT_MESSAGES_LIMIT,
  type GetMessagesQueryDto,
} from './dto/get-messages-query.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { MemoryService } from 'src/memory/memory.service';
import { UserMemoryExtractionService } from 'src/memory/user-memory/user-memory-extraction.service';
import { StreamAbortedError } from 'src/llm/inference';
import { LlmError, LLM_ERROR_MESSAGES } from 'src/llm/llm-error';
import type { MessageRole } from 'src/common/types/message-role';
import type { ChatStreamEvent } from './chat-stream.types';
import { buildMemoryMeta } from './memory-meta';
import { decodeMessageCursor, encodeMessageCursor } from './message-cursor';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private prisma: PrismaService,
    private llmService: LlmService,
    private memoryService: MemoryService,
    private userMemoryExtraction: UserMemoryExtractionService,
  ) {}

  async sendMessage(userId: string, dto: SendMessageDto) {
    const { conversationId, context } = await this.beginTurn(userId, dto);

    this.logger.log('Calling LLM API with memory context...');
    let responseText: string;
    try {
      responseText = await this.llmService.generateResponse(
        dto.content,
        context,
      );
    } catch (error) {
      if (error instanceof LlmError) {
        throw error.code === 'timeout'
          ? new GatewayTimeoutException(LLM_ERROR_MESSAGES.timeout)
          : new ServiceUnavailableException(LLM_ERROR_MESSAGES[error.code]);
      }
      throw error;
    }

    const reply = await this.finishTurn(userId, conversationId, responseText);
    void this.maybeExtractUserMemory(userId, conversationId, dto.content);
    void this.maybeSetAiTitle(conversationId, dto.content, responseText).catch(
      (error) => {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Title update failed: ${message}`);
      },
    );
    return reply;
  }

  /**
   * Same turn as sendMessage, but yields SSE-ready events while the model streams.
   * Events: conversationReady → memory → token* → done → titleUpdated | error
   */
  async *streamMessage(
    userId: string,
    dto: SendMessageDto,
    signal?: AbortSignal,
  ): AsyncGenerator<ChatStreamEvent> {
    const { conversationId, userMessage, context } = await this.beginTurn(
      userId,
      dto,
    );

    yield {
      event: 'conversationReady',
      data: { conversationId, userMessageId: userMessage.id },
    };

    yield {
      event: 'memory',
      data: buildMemoryMeta(conversationId, userMessage.id, context),
    };

    let responseText = '';
    let partial = false;
    let aborted = false;
    let replySaved = false;
    try {
      try {
        for await (const token of this.llmService.streamResponse(
          dto.content,
          context,
          signal,
        )) {
          responseText += token;
          yield { event: 'token', data: { t: token } };
        }
      } catch (error) {
        if (error instanceof StreamAbortedError) {
          aborted = true;
          return;
        }

        const code =
          error instanceof LlmError
            ? error.code
            : error instanceof Error && error.message.includes('TIMEOUT')
              ? 'timeout'
              : 'provider_error';
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Stream LLM error: ${message}`);

        if (!responseText) {
          yield {
            event: 'error',
            data: { code, message: LLM_ERROR_MESSAGES[code] },
          };
          return;
        }
        partial = true;
      }

      if (!responseText) {
        yield {
          event: 'error',
          data: { code: 'empty', message: LLM_ERROR_MESSAGES.empty },
        };
        return;
      }

      const reply = await this.finishTurn(
        userId,
        conversationId,
        responseText,
        partial,
      );
      replySaved = true;

      yield { event: 'done', data: reply };

      if (!partial) {
        void this.maybeExtractUserMemory(userId, conversationId, dto.content);
      }

      try {
        const title = await this.maybeSetAiTitle(
          conversationId,
          dto.content,
          responseText,
        );
        if (title) {
          yield { event: 'titleUpdated', data: { conversationId, title } };
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Title update failed: ${message}`);
      }
    } finally {
      if (!replySaved && responseText && (aborted || signal?.aborted)) {
        await this.finishTurn(userId, conversationId, responseText, true);
      }
    }
  }

  private async beginTurn(userId: string, dto: SendMessageDto) {
    const conversationId = await this.resolveConversation(
      userId,
      dto.conversationId,
    );

    const userMessage = await this.prisma.message.create({
      data: {
        conversationId,
        userId,
        role: 'user',
        content: dto.content,
      },
    });
    this.logger.log('User message created successfully');
    this.persistEmbedding(userMessage.id, dto.content, 'user');

    // Exclude the message just saved — buildMessages appends it as the current turn
    const context = await this.memoryService.buildContext(
      userId,
      conversationId,
      dto.content,
      userMessage.id,
    );

    return { conversationId, userMessage, context };
  }

  private async resolveConversation(userId: string, conversationId?: string) {
    if (!conversationId) {
      const created = await this.prisma.conversation.create({
        data: { title: 'Nova conversa', userId },
      });
      this.logger.log(`New conversation created with ID: ${created.id}`);
      return created.id;
    }

    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });
    if (!conversation) {
      this.logger.error(
        'Conversation not found or does not belong to the user',
      );
      throw new NotFoundException('Conversa não encontrada');
    }
    return conversation.id;
  }

  private async finishTurn(
    userId: string,
    conversationId: string,
    responseText: string,
    partial = false,
  ) {
    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId,
        userId,
        role: 'assistant',
        content: responseText,
      },
    });
    this.persistEmbedding(assistantMessage.id, responseText, 'assistant');

    return {
      id: assistantMessage.id,
      content: responseText,
      conversationId,
      createdAt: assistantMessage.createdAt,
      ...(partial ? { partial: true as const } : {}),
    };
  }

  private persistEmbedding(
    messageId: string,
    content: string,
    role: MessageRole,
  ) {
    this.memoryService.persistMessage(messageId, content).catch((err) => {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to persist ${role} embedding: ${message}`);
    });
  }

  /** Skip fact extraction when the user paused cross-conversation memory. */
  private async maybeExtractUserMemory(
    userId: string,
    conversationId: string,
    userMessage: string,
  ) {
    try {
      const enabled = await this.memoryService.isMemoryEnabled(userId);
      if (!enabled) return;
      this.userMemoryExtraction.schedule({
        userId,
        conversationId,
        userMessage,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`User memory extraction gate failed: ${message}`);
    }
  }

  /** After the first user+assistant pair, ask the LLM for a short sidebar title. */
  private async maybeSetAiTitle(
    conversationId: string,
    userContent: string,
    assistantContent: string,
  ): Promise<string | null> {
    const messageCount = await this.prisma.message.count({
      where: { conversationId },
    });
    if (messageCount !== 2) return null;

    const title = await this.llmService.generateTitle(
      userContent,
      assistantContent,
    );
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { title },
    });
    this.logger.log(`Conversation ${conversationId} titled`);
    return title;
  }

  async getConversationMessages(
    userId: string,
    conversationId: string,
    query: GetMessagesQueryDto = {},
  ) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversa não encontrada');
    }

    const limit = query.limit ?? DEFAULT_MESSAGES_LIMIT;
    const cursor = query.cursor ? decodeMessageCursor(query.cursor) : null;

    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                {
                  createdAt: cursor.createdAt,
                  id: { lt: cursor.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const oldest = page[page.length - 1];
    const nextCursor =
      hasMore && oldest
        ? encodeMessageCursor(oldest.createdAt, oldest.id)
        : null;
    const messages = page.reverse();

    return {
      conversation,
      messages,
      nextCursor,
      hasMore,
    };
  }

  async getUserConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return conversations.map((conv) => ({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
      lastMessage: conv.messages[0]?.content || null,
    }));
  }

  async deleteConversation(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
      select: { id: true },
    });
    if (!conversation) {
      throw new NotFoundException('Conversa não encontrada');
    }

    await this.prisma.conversation.delete({ where: { id: conversationId } });
    this.logger.log(`Conversation ${conversationId} deleted by ${userId}`);
    return { ok: true };
  }
}
