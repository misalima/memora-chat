import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { LlmModule } from 'src/llm/llm.module';
import { MemoryService } from './memory.service';
import { EmbeddingService } from './services/embedding.service';
import { VectorStoreService } from './services/vector-store.service';
import { ShortTermMemoryService } from './services/short-term-memory.service';
import { LongTermMemoryService } from './services/long-term-memory.service';
import { RollingSummaryService } from './services/rolling-summary.service';
import { UserMemoryStore } from './user-memory/user-memory.store';
import { UserMemoryService } from './user-memory/user-memory.service';
import { UserMemoryExtractionService } from './user-memory/user-memory-extraction.service';
import { UserMemoryController } from './user-memory/user-memory.controller';

@Module({
  imports: [PrismaModule, LlmModule],
  controllers: [UserMemoryController],
  providers: [
    MemoryService,
    EmbeddingService,
    VectorStoreService,
    ShortTermMemoryService,
    LongTermMemoryService,
    RollingSummaryService,
    UserMemoryStore,
    UserMemoryService,
    UserMemoryExtractionService,
  ],
  exports: [MemoryService, UserMemoryService, UserMemoryExtractionService],
})
export class MemoryModule {}
