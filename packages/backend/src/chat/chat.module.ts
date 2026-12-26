import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { LlmModule } from 'src/llm/llm.module';
import { MemoryModule } from 'src/memory/memory.module';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [LlmModule, MemoryModule, PrismaModule],
  providers: [ChatService],
  controllers: [ChatController],
  exports: [ChatService, LlmModule],
})
export class ChatModule {}
