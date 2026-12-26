import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { toMessageRole } from 'src/common/types/message-role';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { formatRoleLine } from 'src/llm/prompts';

/** Fold the previous summary into the next LLM input so older history is not dropped. */
export function summaryInput(
  previous: string | null | undefined,
  lines: string[],
): string[] {
  if (!previous) return lines;
  return [`Resumo anterior:\n${previous}`, ...lines];
}

/**
 * Rolling Summary: monitors conversation length and automatically generates
 * a compressed summary when the message count exceeds a threshold.
 * This preserves the "essence" of long conversations while saving tokens.
 */
@Injectable()
export class RollingSummaryService {
  private readonly logger = new Logger(RollingSummaryService.name);
  private readonly threshold: number;
  // In-memory lock: at most one summary per conversation in this process.
  // Multiple backend instances would need a database advisory lock.
  private readonly inProgress = new Set<string>();

  constructor(
    private prisma: PrismaService,
    private llmService: LlmService,
    private configService: ConfigService,
  ) {
    this.threshold = envNumber(
      this.configService,
      'MEMORY_SUMMARY_THRESHOLD',
      20,
    );
    this.logger.log(`Rolling summary threshold: ${this.threshold} messages`);
  }

  /**
   * Returns the latest conversation summary, or null if none exists.
   */
  async getLatestSummary(conversationId: string): Promise<string | null> {
    const summary = await this.prisma.conversationSummary.findFirst({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      select: { summary: true },
    });

    return summary?.summary ?? null;
  }

  /**
   * Checks if the conversation has grown past the threshold since the last summary.
   * If so, generates a new rolling summary and persists it.
   */
  async checkAndSummarize(conversationId: string): Promise<void> {
    if (this.inProgress.has(conversationId)) {
      this.logger.debug(
        `Summary already running for conversation ${conversationId}, skipping`,
      );
      return;
    }
    this.inProgress.add(conversationId);
    try {
      await this.runSummaryCheck(conversationId);
    } finally {
      this.inProgress.delete(conversationId);
    }
  }

  private async runSummaryCheck(conversationId: string): Promise<void> {
    try {
      const latestSummary = await this.prisma.conversationSummary.findFirst({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        select: { messagesIncluded: true, createdAt: true, summary: true },
      });

      const totalMessages = await this.prisma.message.count({
        where: { conversationId },
      });

      const alreadySummarized = latestSummary?.messagesIncluded ?? 0;
      const unsummarizedCount = totalMessages - alreadySummarized;

      if (unsummarizedCount < this.threshold) {
        this.logger.debug(
          `Conversation ${conversationId}: ${unsummarizedCount}/${this.threshold} unsummarized — skipping`,
        );
        return;
      }

      this.logger.log(
        `Conversation ${conversationId}: ${unsummarizedCount} unsummarized messages — generating summary`,
      );

      const messages = await this.prisma.message.findMany({
        where: {
          conversationId,
          ...(latestSummary?.createdAt
            ? { createdAt: { gt: latestSummary.createdAt } }
            : {}),
        },
        orderBy: { createdAt: 'asc' },
        select: { role: true, content: true },
      });

      const formattedMessages = messages.map((m) =>
        formatRoleLine(toMessageRole(m.role), m.content),
      );

      const summaryText = await this.llmService.generateSummary(
        summaryInput(latestSummary?.summary, formattedMessages),
      );

      if (!summaryText) {
        this.logger.warn(
          `Rolling summary not saved for conversation ${conversationId}: no summary generated`,
        );
        return;
      }

      await this.prisma.conversationSummary.create({
        data: {
          conversationId,
          summary: summaryText,
          messagesIncluded: totalMessages,
        },
      });

      this.logger.log(
        `Rolling summary created for conversation ${conversationId} (${totalMessages} msgs covered)`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Rolling summary failed for ${conversationId}: ${message}`,
      );
    }
  }
}
