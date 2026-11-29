import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SendMessageDto } from './dto/send-message.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { MemoryService } from 'src/memory/memory.service';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private prisma: PrismaService,
    private llmService: LlmService,
    private memoryService: MemoryService,
  ) {}

  async sendMessage(userId: string, dto: SendMessageDto) {
    let conversationId = dto.conversationId;

    if (!conversationId) {
      const newConversation = await this.prisma.conversation.create({
        data: {
          title: `Nova conversa`,
          userId: userId,
        },
      });
      conversationId = newConversation.id;
      this.logger.log(`New conversation created with ID: ${conversationId}`);
    } else {
      const conversation = await this.prisma.conversation.findFirst({
        where: { id: conversationId, userId },
      });
      if (!conversation) {
        this.logger.error(
          'Conversation not found or does not belong to the user',
        );
        throw new NotFoundException('Conversation not found');
      }
    }

    // Save user message
    const userMessage = await this.prisma.message.create({
      data: {
        conversationId,
        userId,
        role: 'user',
        content: dto.content,
      },
    });
    this.logger.log('User message created successfully');

    // Persist user message embedding (fire-and-forget)
    this.memoryService
      .persistMessage(userMessage.id, dto.content)
      .catch((err) => {
        this.logger.error(`Failed to persist user embedding: ${err.message}`);
      });

    // Exclude the message just saved — buildMessages appends it as the current turn
    const context = await this.memoryService.buildContext(
      conversationId,
      dto.content,
      userMessage.id,
    );

    // Generate LLM response with full memory context
    this.logger.log('Calling LLM API with memory context...');
    const responseText = await this.llmService.generateResponse(
      dto.content,
      context,
    );

    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId: conversationId,
        userId,
        role: 'assistant',
        content: responseText,
      },
    });

    // Persist assistant message embedding (fire-and-forget)
    this.memoryService
      .persistMessage(assistantMessage.id, responseText)
      .catch((err) => {
        this.logger.error(
          `Failed to persist assistant embedding: ${err.message}`,
        );
      });

    const title = await this.maybeSetAiTitle(
      conversationId,
      dto.content,
      responseText,
    );

    return {
      id: assistantMessage.id,
      content: responseText,
      conversationId,
      createdAt: assistantMessage.createdAt,
      ...(title ? { title } : {}),
    };
  }

  /**
   * Same turn as sendMessage, but yields SSE-ready events while the model streams.
   * Events: conversationReady → token* → done | error
   */
  async *streamMessage(
    userId: string,
    dto: SendMessageDto,
  ): AsyncGenerator<{ event: string; data: Record<string, unknown> }> {
    let conversationId = dto.conversationId;

    if (!conversationId) {
      const newConversation = await this.prisma.conversation.create({
        data: {
          title: `Nova conversa`,
          userId,
        },
      });
      conversationId = newConversation.id;
      this.logger.log(`New conversation created with ID: ${conversationId}`);
    } else {
      const conversation = await this.prisma.conversation.findFirst({
        where: { id: conversationId, userId },
      });
      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }
    }

    const userMessage = await this.prisma.message.create({
      data: {
        conversationId,
        userId,
        role: 'user',
        content: dto.content,
      },
    });

    this.memoryService
      .persistMessage(userMessage.id, dto.content)
      .catch((err) => {
        this.logger.error(`Failed to persist user embedding: ${err.message}`);
      });

    yield {
      event: 'conversationReady',
      data: { conversationId, userMessageId: userMessage.id },
    };

    const context = await this.memoryService.buildContext(
      conversationId,
      dto.content,
      userMessage.id,
    );

    let responseText = '';
    try {
      for await (const token of this.llmService.streamResponse(
        dto.content,
        context,
      )) {
        responseText += token;
        yield { event: 'token', data: { t: token } };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Stream LLM error: ${message}`);
      if (!responseText) {
        responseText =
          message.includes('TIMEOUT')
            ? 'A IA está demorando para responder. Tente novamente em alguns instantes.'
            : 'Desculpe, estou com problemas técnicos. Tente novamente mais tarde.';
        yield { event: 'token', data: { t: responseText } };
      }
    }

    if (!responseText) {
      responseText = 'Desculpe, não consegui gerar uma resposta.';
      yield { event: 'token', data: { t: responseText } };
    }

    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId,
        userId,
        role: 'assistant',
        content: responseText,
      },
    });

    this.memoryService
      .persistMessage(assistantMessage.id, responseText)
      .catch((err) => {
        this.logger.error(
          `Failed to persist assistant embedding: ${err.message}`,
        );
      });

    const title = await this.maybeSetAiTitle(
      conversationId,
      dto.content,
      responseText,
    );

    yield {
      event: 'done',
      data: {
        id: assistantMessage.id,
        content: responseText,
        conversationId,
        createdAt: assistantMessage.createdAt,
        ...(title ? { title } : {}),
      },
    };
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
    this.logger.log(`Conversation ${conversationId} titled: ${title}`);
    return title;
  }

  async getConversationMessages(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      conversation,
      messages,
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
      throw new NotFoundException('Conversation not found');
    }

    await this.prisma.conversation.delete({ where: { id: conversationId } });
    this.logger.log(`Conversation ${conversationId} deleted by ${userId}`);
    return { ok: true };
  }
}
