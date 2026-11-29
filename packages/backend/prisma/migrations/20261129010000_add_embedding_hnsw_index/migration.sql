-- CreateIndex
CREATE INDEX "MessageEmbedding_embedding_hnsw_idx" ON "MessageEmbedding" USING hnsw (embedding vector_cosine_ops);
