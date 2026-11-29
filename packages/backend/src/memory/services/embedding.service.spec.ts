import { readGeminiEmbedding } from './embedding.service';

describe('readGeminiEmbedding', () => {
  it('returns values when the length matches', () => {
    expect(
      readGeminiEmbedding({ embedding: { values: [0.1, 0.2] } }, 2),
    ).toEqual([0.1, 0.2]);
  });

  it('rejects a body that is not the expected width', () => {
    expect(() =>
      readGeminiEmbedding({ embedding: { values: [1] } }, 1536),
    ).toThrow(/1536/);
    expect(() => readGeminiEmbedding({}, 1536)).toThrow(/1536/);
  });
});
