import { BadRequestException } from '@nestjs/common';
import { decodeMessageCursor, encodeMessageCursor } from './message-cursor';

describe('message-cursor', () => {
  it('round-trips createdAt and id', () => {
    const createdAt = new Date('2026-01-15T12:34:56.789Z');
    const encoded = encodeMessageCursor(createdAt, 'msg-42');
    const decoded = decodeMessageCursor(encoded);

    expect(decoded.id).toBe('msg-42');
    expect(decoded.createdAt.toISOString()).toBe(createdAt.toISOString());
  });

  it('rejects malformed cursors', () => {
    expect(() => decodeMessageCursor('not-valid')).toThrow(BadRequestException);
    expect(() =>
      decodeMessageCursor(
        Buffer.from(
          JSON.stringify({ createdAt: 'nope', id: 'x' }),
          'utf8',
        ).toString('base64url'),
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      decodeMessageCursor(
        Buffer.from(
          JSON.stringify({ createdAt: '2026-01-01T00:00:00.000Z' }),
          'utf8',
        ).toString('base64url'),
      ),
    ).toThrow(BadRequestException);
  });
});
