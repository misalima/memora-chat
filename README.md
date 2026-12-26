# Memora

Memora is a full-stack AI chat app with layered conversational memory. I built it as a weekend learning project. Every reply is generated from four context sources: a short-term window of recent messages, long-term semantic retrieval (RAG) over earlier messages in the same conversation, a rolling summary that compresses long histories, and durable user facts (`UserMemory`) remembered across conversations. The backend is NestJS with PostgreSQL + pgvector (via Prisma), chat goes to Groq (OpenAI-compatible) and embeddings go to Gemini (`gemini-embedding-2` at 1536 dimensions), and the frontend is a React + Vite chat UI.

## Features

- **Authentication**: register / login with bcrypt-hashed passwords and JWT (Passport), plus a protected `GET /auth/me`.
- **Chat with persistent conversations**: messages and conversations are stored in PostgreSQL. A conversation is created on the first message, and after the first assistant reply the LLM picks a short title from that exchange.
- **Short-term memory**: the last `MEMORY_SHORT_TERM_LIMIT` (default 10) messages are sent to the LLM in chronological order.
- **Long-term memory (RAG)**: each user and assistant message is embedded in the background and stored in a `vector(1536)` column with an HNSW index. On every turn, the query is embedded once and the top-K (`MEMORY_LONG_TERM_TOP_K`, default 5) most similar messages are fetched by cosine similarity (`<=>`). Only results with similarity >= `MEMORY_SIMILARITY_THRESHOLD` (default 0.5) are kept.
- **Rolling summary**: once a conversation has `MEMORY_SUMMARY_THRESHOLD` (default 20) unsummarized messages, the LLM writes a summary in the background. The summary is saved and added to later prompts.
- **Cross-conversation memory (UserMemory)**: after a complete turn, a background LLM call extracts durable facts about the user (`add` / `update` / `delete`), stores them with optional embeddings, and injects relevant facts into future prompts in any conversation. Users can list, edit, and delete saved memories from the sidebar.
- **Resilience**: a global 60s request timeout, a 45s LLM timeout, and a 15s embedding timeout with 3 retries and exponential backoff. Memory failures are non-fatal: retrieval and embedding errors are logged and the chat keeps working.
- **Mock mode**: without `LLM_API_KEY` the LLM returns canned responses and no user memories are extracted; without `EMBEDDING_API_KEY` embeddings are random vectors (user memories are still saved without vectors and read by recency). You can run the UI end-to-end offline, but RAG results are meaningless in that mode.
- **Frontend**: login and register pages, a conversation sidebar grouped by date, editorial message layout, syntax-highlighted code blocks with a copy button, a stop-generation control, voice dictation in the composer, cursor-paginated message history, a memory chip that opens the context used for each reply, and a "Memórias salvas" dialog (React 19, React Router, Tailwind CSS 4, Axios).

## Architecture

```mermaid
flowchart LR
    U[User message] --> S[(Save message in Postgres)]
    S -. async .-> E[Embed + store in pgvector]
    U --> M{MemoryService.buildContext}
    M --> ST[Short-term: last N messages]
    M --> LT[Long-term: shared query embed -> top-K cosine search -> keep similarity >= 0.5]
    M --> RS[Rolling summary: latest stored summary]
    M --> UM[User memories]
    M -. async .-> CS[Check threshold -> LLM summarizes -> save]
    ST --> P[Prompt: system -> user facts -> summary -> relevant excerpts -> recent -> current message]
    LT --> P
    RS --> P
    UM --> P
    P --> L[LLM chat completion]
    L --> R[Save assistant reply + embed it async]
    R -. async .-> EX[Extract durable facts -> UserMemory]
```

The four retrievals run in parallel (`Promise.all`) after a single query embedding. The prompt is built in `buildMessages` in this order: system prompt, known user facts, conversation summary, RAG excerpts, recent messages, then the current user message.

### Cross-conversation memory (UserMemory)

- **Extraction**: after a complete (non-partial) turn, `UserMemoryExtractionService` analyzes only the user message against up to 20 existing memories and applies structured JSON operations (`add` / `update` / `delete`). One extraction runs per user at a time; a newer turn waits and replaces any pending one.
- **Dedup**: identical normalized text is ignored; with real embeddings, cosine similarity >= 0.88 also blocks duplicates. Content is capped at 240 characters and 100 memories per user.
- **Retrieval**: with 30 or fewer memories (or without a real query embedding), all facts are injected. Above that, top 10 similar facts with similarity >= 0.45 plus up to 3 recent `profile` facts are used.
- **Control**: `GET/PATCH/DELETE /memories` plus the sidebar "Memórias" dialog. There is no real-time "memory saved" toast — extraction finishes after `done`, so the modal shows the updated list when reopened.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | NestJS 11, TypeScript, Passport JWT, class-validator |
| Database | PostgreSQL 15 + pgvector (`pgvector/pgvector:pg15` Docker image) |
| ORM | Prisma 7 (`@prisma/adapter-pg`); raw SQL for vector insert/search |
| LLM | Groq `POST /chat/completions` (default `llama-3.3-70b-versatile`) |
| Embeddings | Gemini `embedContent` (`gemini-embedding-2`, 1536 dimensions) |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios |
| Monorepo | pnpm workspace (`backend`, `frontend`) |

## Project structure

```
packages/
├── backend/
│   ├── docker-compose.yml        # Postgres + pgvector
│   ├── prisma/                   # schema.prisma + migrations (init, LTM, HNSW, UserMemory)
│   └── src/
│       ├── auth/                 # register/login, JWT strategy & guard
│       ├── chat/                 # /chat endpoints, conversation flow, memory SSE meta
│       ├── llm/                  # chat completion, summarization, extraction prompts
│       ├── memory/
│       │   ├── memory.service.ts # orchestrates the 4 memory layers
│       │   ├── user-memory/      # store, retrieval, extraction, REST /memories
│       │   └── services/         # short-term, long-term, rolling-summary,
│       │                         # embedding, vector-store (pgvector)
│       ├── prisma/               # PrismaService
│       └── common/interceptors/  # global timeout
├── frontend/src/
│   ├── pages/                    # auth/Login, auth/Register, chat/ChatPage
│   ├── components/memory/        # chip, context panel, saved memories dialog
│   └── services/                 # Axios client, auth, chat & memories API calls
```

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | - | Create account |
| POST | `/auth/login` | - | Returns JWT |
| GET | `/auth/me` | JWT | Current user (includes `memoryEnabled`, `customInstructions`) |
| GET | `/users/me` | JWT | Same profile payload as `/auth/me` |
| PATCH | `/users/me` | JWT | Update `firstName`, `lastName`, `memoryEnabled`, and/or `customInstructions` |
| PATCH | `/users/me/password` | JWT | `{ currentPassword, newPassword }` |
| DELETE | `/users/me/conversations` | JWT | Delete all conversations for the user (keeps saved `UserMemory` rows) → `{ deletedCount }` |
| POST | `/chat/send` | JWT | `{ content, conversationId? }` → assistant reply |
| POST | `/chat/send/stream` | JWT | Same payload; SSE events `conversationReady`, `memory`, `token`, `done`, `titleUpdated`, `error` |
| GET | `/chat/conversations` | JWT | User's conversations |
| GET | `/chat/conversations/:id/messages` | JWT | Paginated messages (`limit` default 40, max 100; optional `cursor`) → `{ conversation, messages, nextCursor, hasMore }` |
| DELETE | `/chat/conversations/:id` | JWT | Delete a conversation |
| GET | `/memories` | JWT | List saved cross-conversation user memories |
| PATCH | `/memories/:id` | JWT | Edit a saved memory |
| DELETE | `/memories/:id` | JWT | Delete one saved memory |
| DELETE | `/memories` | JWT | Clear all saved memories |
| GET | `/memories` | JWT | List durable user memories |
| PATCH | `/memories/:id` | JWT | Edit content and/or category |
| DELETE | `/memories/:id` | JWT | Delete one memory |
| DELETE | `/memories` | JWT | Clear all memories for the user |

The frontend calls `/api/*`, and the Vite dev server proxies those requests to `http://localhost:3000` with the `/api` prefix removed.

Each chat message is limited to 4000 characters. Each user memory is limited to 240 characters.

The stream emits `memory` right after `conversationReady`, before the first `token`. The payload includes `shortTermCount`, `summaryUsed`, `summaryPreview`, RAG `excerpts` (`id`, `role`, `snippet`, `similarity`, `createdAt`), and `userMemories` (`id`, `content`, `category`, optional `similarity`). The UI keeps those metadata only for replies from the current session: after a reload, older messages no longer show the memory chip. Persisting that per message would need a new table and is out of scope here. Facts extracted in a turn only appear in the saved-memories modal after it is opened again — there is no live "memory saved" event.

While a reply is streaming, **Parar geração** aborts the request. Any partial assistant text already received stays in the conversation and is saved on the server; partial replies do not trigger user-memory extraction.

## Screenshots

![Chat with the memory context panel open, light theme](docs/screenshots/chat-memory-light.webp)

![Chat with the memory context panel open, dark theme](docs/screenshots/chat-memory-dark.webp)

![Context panel showing user memories from other conversations, light theme](docs/screenshots/chat-user-memory-light.webp)

![Saved memories dialog, light theme](docs/screenshots/saved-memories-light.webp)

![Saved memories dialog, dark theme](docs/screenshots/saved-memories-dark.webp)

The stream emits `memory` right after `conversationReady`, before the first `token`. The payload includes `shortTermCount`, `summaryUsed`, `summaryPreview`, and RAG `excerpts` (`id`, `role`, `snippet`, `similarity`, `createdAt`). The UI keeps those metadata only for replies from the current session: after a reload, older messages no longer show the memory chip. Persisting that per message would need a new table and is out of scope here.

While a reply is streaming, **Parar geração** aborts the request. Any partial assistant text already received stays in the conversation and is saved on the server.

## Screenshots

![Chat with the memory context panel open, light theme](docs/screenshots/chat-memory-light.webp)

![Chat with the memory context panel open, dark theme](docs/screenshots/chat-memory-dark.webp)

## Getting started

### Prerequisites

- Node.js >= 18 and pnpm
- Docker (for PostgreSQL + pgvector)
- Optional: a Groq API key and a Google AI Studio key (without them, chat and embeddings stay in mock mode). GitHub Models was retired on July 30, 2026.

### Setup

```bash
git clone https://github.com/misalima/memora-chat.git
cd memora-chat
pnpm install

cd packages/backend
cp .env.example .env              # then fill in LLM_API_KEY and EMBEDDING_API_KEY
docker compose up -d              # Postgres + pgvector on :5432
pnpm exec prisma migrate dev      # applies migrations, enables the vector extension
pnpm exec prisma generate         # generates the client into src/generated/prisma
```

### Environment variables (`packages/backend/.env`)

| Variable | Default / example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://memora_user:memora123@localhost:5432/memora_db?schema=public` | Matches docker-compose |
| `JWT_SECRET` | `memora-secret-key` | JWT signing secret (change it) |
| `PORT` | `3000` | Backend port |
| `LLM_BASE_URL` | `https://api.groq.com/openai/v1` | Groq chat endpoint |
| `LLM_API_KEY` | – | Groq key; if empty, chat mock mode (no memory extraction) |
| `LLM_MODEL` | `llama-3.3-70b-versatile` | Chat model |
| `EMBEDDING_API_KEY` | – | Google AI Studio key; if empty, embedding mock mode |
| `EMBEDDING_MODEL` | `gemini-embedding-2` | Gemini embedding model |
| `EMBEDDING_DIMENSIONS` | `1536` | Must match `vector(1536)`. Changing model means deleting old `MessageEmbedding` rows |
| `MEMORY_SHORT_TERM_LIMIT` | `10` | Recent messages window |
| `MEMORY_LONG_TERM_TOP_K` | `5` | Vector search results |
| `MEMORY_SIMILARITY_THRESHOLD` | `0.5` | Minimum cosine similarity kept in RAG |
| `MEMORY_SUMMARY_THRESHOLD` | `20` | Unsummarized messages before a new summary |
| `USER_MEMORY_INJECT_ALL_UP_TO` | `30` | Inject all user memories up to this count |
| `USER_MEMORY_TOP_K` | `10` | Similar memories fetched above that count |
| `USER_MEMORY_SIMILARITY_THRESHOLD` | `0.45` | Minimum similarity in search mode |
| `USER_MEMORY_MAX_PER_USER` | `100` | Hard cap of memories per user |

### Run

```bash
# from the repo root: backend (:3000) + frontend (:5173)
pnpm dev
```

Open http://localhost:5173, create an account, and start chatting.

### Tests

```bash
cd packages/backend
pnpm test          # unit tests (Jest)
pnpm test:e2e      # e2e (Supertest)
```

## Roadmap

- Token-aware context budgeting instead of fixed message counts
- Document upload and RAG over files
- Allow users to disable memory

## What I learned

- **Similarity thresholds matter**: top-K alone always returns *something*, so a minimum cosine similarity (0.5 here) is needed to keep irrelevant past messages out of the prompt.
- **Context is a budget**: splitting memory into a recent window, retrieved excerpts, a compressed summary, and durable user facts keeps long conversations within the model's context window while preserving older facts across chats.
- **Keep the hot path fast**: embedding persistence, summarization, and fact extraction run fire-and-forget, so slow or failing AI calls don't block or break the chat reply.
- **pgvector with Prisma** needs `Unsupported("vector")` columns and raw SQL for inserts and cosine-distance queries.

## Further reading

I wrote about the concepts behind this project (in Portuguese): [O que é RAG e por que ele faz diferença em um chat com IA](https://medium.com/@misael.lima/o-que-%C3%A9-rag-e-por-que-ele-faz-diferen%C3%A7a-em-um-chat-com-ia-823733bf8c1e)

## Author

Misael Lima – [GitHub](https://github.com/misalima)
