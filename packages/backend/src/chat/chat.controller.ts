import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Res,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { GetMessagesQueryDto } from './dto/get-messages-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard';
import {
  describeError,
  toPublicStreamError,
  type ChatStreamEvent,
} from './chat-stream.types';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(private readonly chatService: ChatService) {}

  @Post('send')
  sendMessage(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(req.user.userId, dto);
  }

  @Post('send/stream')
  async streamMessage(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const write = (event: ChatStreamEvent['event'], data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const abortController = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    try {
      for await (const chunk of this.chatService.streamMessage(
        req.user.userId,
        dto,
        abortController.signal,
      )) {
        if (clientClosed) break;
        write(chunk.event, chunk.data);
      }
    } catch (error) {
      const publicError = toPublicStreamError(error);
      this.logger.error(`Stream failed: ${describeError(error)}`);
      if (!clientClosed) write('error', publicError);
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Get('conversations')
  getConversations(@Request() req: AuthenticatedRequest) {
    return this.chatService.getUserConversations(req.user.userId);
  }

  @Get('conversations/:id/messages')
  getMessages(
    @Request() req: AuthenticatedRequest,
    @Param('id') conversationId: string,
    @Query() query: GetMessagesQueryDto,
  ) {
    return this.chatService.getConversationMessages(
      req.user.userId,
      conversationId,
      query,
    );
  }

  @Delete('conversations/:id')
  deleteConversation(
    @Request() req: AuthenticatedRequest,
    @Param('id') conversationId: string,
  ) {
    return this.chatService.deleteConversation(req.user.userId, conversationId);
  }
}
