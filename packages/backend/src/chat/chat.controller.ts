import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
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

    const write = (event: string, data: Record<string, unknown>) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      for await (const chunk of this.chatService.streamMessage(
        req.user.userId,
        dto,
      )) {
        write(chunk.event, chunk.data);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      write('error', { message });
    } finally {
      res.end();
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
  ) {
    return this.chatService.getConversationMessages(
      req.user.userId,
      conversationId,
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
