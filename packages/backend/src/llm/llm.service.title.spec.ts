import { cleanTitle } from './llm.service';

describe('cleanTitle', () => {
  it('strips quotes and collapses whitespace', () => {
    expect(cleanTitle('  "Olá mundo"  ', 'fallback')).toBe('Olá mundo');
  });

  it('falls back when the model returns empty output', () => {
    expect(cleanTitle('   ', 'Dúvida sobre Nest')).toBe('Dúvida sobre Nest');
  });

  it('truncates long titles', () => {
    const long = 'a'.repeat(80);
    expect(cleanTitle(long, 'x')).toBe(`${'a'.repeat(57)}...`);
  });
});
