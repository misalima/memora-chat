# Memora

Memora is a full-stack AI chat app with layered conversational memory. I built it as a weekend learning project. Every reply is generated from three context sources: a short-term window of recent messages, long-term semantic retrieval (RAG) over earlier messages in the same conversation, and a rolling summary that compresses long histories. The backend is NestJS with PostgreSQL + pgvector (via Prisma), the LLM and embeddings are served through the Azure AI Inference SDK (GitHub Models endpoint by default), and the frontend is a React + Vite chat UI.

> Screenshot / GIF: _coming soon_ (`docs/demo.gif`)

## Features

- **Authentication**: register / login with bcrypt-hashed passwords and JWT (Passport), plus a protected `GET /auth/me`.
- **Chat with persistent conversations**: messages and conversations are stored in PostgreSQL. A conversation is created on the first message, and its title comes from that first message.
- **Short-term memory**: the last `MEMORY_SHORT_TERM_LIMIT` (default 10) messages are sent to the LLM in chronological order.
- **Long-term memory (RAG)**: each user and assistant message is embedded in the background and stored in a `vector(1536)` column. On every turn, the query is embedded and the top-K (`MEMORY_LONG_TERM_TOP_K`, default 5) most similar messages are fetched by cosine similarity (`<=>`). Only results with similarity >= 0.5 are kept.
- **Rolling summary**: once a conversation has `MEMORY_SUMMARY_THRESHOLD` (default 20) unsummarized messages, the LLM writes a summary in the background. The summary is saved and added to later prompts.
- **Resilience**: a global 60s request timeout, a 45s LLM timeout, and a 15s embedding timeout with 3 retries and exponential backoff. Memory failures are non-fatal: retrieval and embedding errors are logged and the chat keeps working.
- **Mock mode**: without an API token, the LLM returns canned responses and embeddings are random vectors. You can run the UI end-to-end offline, but RAG results are meaningless in this mode.
- **Frontend**: login and register pages, a conversation sidebar, message history, sending messages, and loading states (React 19, React Router, Tailwind CSS 4, Axios).

## Architecture

```mermaid
flowchart LR
    U[User message] --> S[(Save message in Postgres)]
    S -. async .-> E[Embed + store in pgvector]
    U --> M{MemoryService.buildContext}
    M --> ST[Short-term: last N messages]
    M --> LT[Long-term: embed query -> top-K cosine search -> keep similarity >= 0.5]
    M --> RS[Rolling summary: latest stored summary]
    M -. async .-> CS[Check threshold -> LLM summarizes -> save]
    ST --> P[Prompt: system -> summary -> relevant excerpts -> recent -> current message]
    LT --> P
    RS --> P
    P --> L[LLM chat completion]
    L --> R[Save assistant reply + embed it async]
```

The three retrievals run in parallel (`Promise.all`). The prompt is built in `LlmService.buildMessages` in this order: system prompt, conversation summary, RAG excerpts, recent messages, then the current user message.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | NestJS 11, TypeScript, Passport JWT, class-validator |
| Database | PostgreSQL 15 + pgvector (`pgvector/pgvector:pg15` Docker image) |
| ORM | Prisma 7 (`@prisma/adapter-pg`); raw SQL for vector insert/search |
| LLM | `@azure-rest/ai-inference` against GitHub Models (default `openai/gpt-4.1-mini`) |
| Embeddings | Same endpoint, `openai/text-embedding-3-large` reduced to 1536 dimensions |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios |
| Monorepo | npm workspaces (`backend`, `frontend`, `shared` types) |

## Project structure

```
packages/
├── backend/
│   ├── docker-compose.yml        # Postgres + pgvector
│   ├── prisma/                   # schema.prisma + migrations (init, LTM tables)
│   └── src/
│       ├── auth/                 # register/login, JWT strategy & guard
│       ├── chat/                 # /chat endpoints, conversation flow
│       ├── llm/                  # chat completion, summarization, prompt building
│       ├── memory/
│       │   ├── memory.service.ts # orchestrates the 3 memory layers
│       │   └── services/         # short-term, long-term, rolling-summary,
│       │                         # embedding, vector-store (pgvector)
│       ├── prisma/               # PrismaService
│       └── common/interceptors/  # global timeout
├── frontend/src/
│   ├── pages/                    # auth/Login, auth/Register, chat/ChatPage
│   └── services/                 # Axios client, auth & chat API calls
└── shared/src/types/             # shared TypeScript types
```

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | - | Create account |
| POST | `/auth/login` | - | Returns JWT |
| GET | `/auth/me` | JWT | Current user |
| POST | `/chat/send` | JWT | `{ content, conversationId? }` → assistant reply |
| GET | `/chat/conversations` | JWT | User's conversations |
| GET | `/chat/conversations/:id/messages` | JWT | Messages of a conversation |

The frontend calls `/api/*`, and the Vite dev server proxies those requests to `http://localhost:3000` with the `/api` prefix removed.

## Getting started

### Prerequisites

- Node.js >= 18 and npm
- Docker (for PostgreSQL + pgvector)
- Optional: a GitHub token with access to GitHub Models (without one, the app runs in mock mode)

### Setup

```bash
git clone https://github.com/misalima/memora-chat.git
cd memora-chat
npm install

cd packages/backend
cp .env.example .env              # then fill in AZURE_TOKEN
docker compose up -d              # Postgres + pgvector on :5432
npx prisma migrate dev            # applies migrations, enables the vector extension
npx prisma generate               # generates the client into src/generated/prisma
```

### Environment variables (`packages/backend/.env`)

| Variable | Default / example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://memora_user:memora123@localhost:5432/memora_db?schema=public` | Matches docker-compose |
| `JWT_SECRET` | `memora-secret-key` | JWT signing secret (change it) |
| `PORT` | `3000` | Backend port |
| `AZURE_ENDPOINT` | `https://models.github.ai/inference` | Inference endpoint |
| `AZURE_TOKEN` | – | GitHub/Azure token; if empty, mock mode |
| `AZURE_MODEL` | `openai/gpt-4.1-mini` | Chat model |
| `EMBEDDING_MODEL` | `openai/text-embedding-3-large` | Embedding model |
| `EMBEDDING_DIMENSIONS` | `1536` | Must match `vector(1536)` in the schema |
| `MEMORY_SHORT_TERM_LIMIT` | `10` | Recent messages window |
| `MEMORY_LONG_TERM_TOP_K` | `5` | Vector search results |
| `MEMORY_SUMMARY_THRESHOLD` | `20` | Unsummarized messages before a new summary |

### Run

```bash
# from the repo root: backend (:3000) + frontend (:5173)
npm run dev
```

Open http://localhost:5173, create an account, and start chatting.

### Tests

```bash
cd packages/backend
npm test          # unit tests (Jest)
npm run test:e2e  # e2e (Supertest)
```

The current specs are mostly scaffolded and need test module/provider setup (see Roadmap).

## Roadmap

- Document upload and RAG over files (shared `Document` types and the `pdf-parse` dependency are present, but no endpoint exists yet)
- Fix and expand the test suite (unit tests for the memory layers)
- Make the similarity threshold configurable and add an ANN index (HNSW/IVFFlat) on embeddings
- Token-aware context budgeting instead of fixed message counts
- Streaming responses

## What I learned

- **Similarity thresholds matter**: top-K alone always returns *something*, so a minimum cosine similarity (0.5 here) is needed to keep irrelevant past messages out of the prompt.
- **Context is a budget**: splitting memory into a recent window, retrieved excerpts, and a compressed summary keeps long conversations within the model's context window while preserving older facts.
- **Keep the hot path fast**: embedding persistence and summarization run fire-and-forget, so slow or failing AI calls don't block or break the chat reply.
- **pgvector with Prisma** needs `Unsupported("vector")` columns and raw SQL for inserts and cosine-distance queries.

## Further reading

I wrote about the concepts behind this project (in Portuguese): [O que é RAG e por que ele faz diferença em um chat com IA](https://medium.com/@misael.lima/o-que-%C3%A9-rag-e-por-que-ele-faz-diferen%C3%A7a-em-um-chat-com-ia-823733bf8c1e)

## Author

Misael Lima – [GitHub](https://github.com/misalima)
