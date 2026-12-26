export const USER_MEMORY_LIMITS = {
  /** tamanho máximo de um fato, em caracteres */
  maxContentLength: 240,
  /** máximo de memórias por usuário */
  maxPerUser: 100,
  /** até este total, injeta todas as memórias no prompt */
  injectAllUpTo: 30,
  /** acima disso, quantas memórias similares buscar */
  topK: 10,
  /** similaridade mínima para entrar no prompt (modo busca) */
  similarityThreshold: 0.45,
  /** fatos de perfil mais recentes sempre incluídos (modo busca) */
  pinnedProfile: 3,
  /** memórias existentes mostradas ao extrator */
  extractionCandidates: 20,
  /** similaridade a partir da qual um "add" é tratado como duplicata */
  duplicateThreshold: 0.88,
} as const;
