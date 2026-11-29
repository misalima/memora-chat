import { summaryInput } from './rolling-summary.service';

describe('summaryInput', () => {
  it('returns only the new lines when there is no previous summary', () => {
    expect(summaryInput(null, ['a', 'b'])).toEqual(['a', 'b']);
    expect(summaryInput(undefined, ['a'])).toEqual(['a']);
  });

  it('prefixes the previous summary so older history is kept', () => {
    expect(summaryInput('falou de gatos', ['Usuário: oi'])).toEqual([
      'Resumo anterior:\nfalou de gatos',
      'Usuário: oi',
    ]);
  });
});
