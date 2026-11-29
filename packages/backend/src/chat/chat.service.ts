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
    const { conversationId, context } = await this.beginTurn(userId, dto);

    this.logger.log('Calling LLM API with memory context...');
    const responseText = await this.llmService.generateResponse(
      dto.content,
      context,
    );

    return this.finishTurn(userId, conversationId, dto.content, responseText);
  }

  /**
   * Same turn as sendMessage, but yields SSE-ready events while the model streams.
   * Events: conversationReady → token* → done | error
   */
  async *streamMessage(
    userId: string,
    dto: SendMessageDto,
  ): AsyncGenerator<{ event: string; data: Record<string, unknown> }> {
    const { conversationId, userMessage, context } = await this.beginTurn(
      userId,
      dto,
    );

    yield {
      event: 'conversationReady',
      data: { conversationId, userMessageId: userMessage.id },
    };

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
        responseText = message.includes('TIMEOUT')
          ? 'A IA está demorando para responder. Tente novamente em alguns instantes.'
          : 'Desculpe, estou com problemas técnicos. Tente novamente mais tarde.';
        yield { event: 'token', data: { t: responseText } };
      }
    }

    if (!responseText) {
      responseText = 'Desculpe, não consegui gerar uma resposta.';
      yield { event: 'token', data: { t: responseText } };
    }

    const reply = await this.finishTurn(
      userId,
      conversationId,
      dto.content,
      responseText,
    );
    yield { event: 'done', data: reply };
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
      throw new NotFoundException('Conversation not found');
    }
    return conversation.id;
  }

  private async finishTurn(
    userId: string,
    conversationId: string,
    userContent: string,
    responseText: string,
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

    const title = await this.maybeSetAiTitle(
      conversationId,
      userContent,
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

  private persistEmbedding(messageId: string, content: string, role: string) {
    this.memoryService.persistMessage(messageId, content).catch((err) => {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to persist ${role} embedding: ${message}`);
    });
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
