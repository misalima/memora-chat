import { ConfigService } from '@nestjs/config';
import { envNumber } from './env-number';

function configWith(value: unknown): ConfigService {
  return {
    get: () => value,
  } as unknown as ConfigService;
}

describe('envNumber', () => {
  it('returns the fallback when the value is missing', () => {
    expect(envNumber(configWith(undefined), 'LIMIT', 10)).toBe(10);
    expect(envNumber(configWith(null), 'LIMIT', 10)).toBe(10);
    expect(envNumber(configWith(''), 'LIMIT', 10)).toBe(10);
  });

  it('parses a numeric string', () => {
    expect(envNumber(configWith('12'), 'LIMIT', 10)).toBe(12);
    expect(envNumber(configWith(7), 'LIMIT', 10)).toBe(7);
  });

  it('returns the fallback when the value is not a finite number', () => {
    expect(envNumber(configWith('abc'), 'LIMIT', 10)).toBe(10);
    expect(envNumber(configWith('Infinity'), 'LIMIT', 10)).toBe(10);
  });
});
