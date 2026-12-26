import { BadRequestException } from '@nestjs/common';

export type MessageCursor = {
  createdAt: Date;
  id: string;
};

export function encodeMessageCursor(createdAt: Date, id: string): string {
  return Buffer.from(
    JSON.stringify({ createdAt: createdAt.toISOString(), id }),
    'utf8',
  ).toString('base64url');
}

export function decodeMessageCursor(cursor: string): MessageCursor {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as { createdAt?: unknown; id?: unknown };
    if (
      typeof parsed.createdAt !== 'string' ||
      typeof parsed.id !== 'string' ||
      !parsed.id.trim()
    ) {
      throw new Error('invalid cursor shape');
    }
    const createdAt = new Date(parsed.createdAt);
    if (Number.isNaN(createdAt.getTime())) {
      throw new Error('invalid cursor date');
    }
    return { createdAt, id: parsed.id };
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException('Cursor inválido');
  }
}
