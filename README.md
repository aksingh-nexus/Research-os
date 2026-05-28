# ProofLayer AI (Research-OS)

Inspection-first explainable RAG workspace with Next.js, PostgreSQL + pgvector, Redis, BullMQ, and OpenAI.

## Demo Mode (no login / no DB)

By default, `DEMO_MODE=true` (see `.env.example`). In Demo Mode:

- No login required
- No database required
- A demo workspace, chat, documents, and claim inspection payloads are served from in-memory data
- Uploads are disabled

## Quick start

1. Copy environment file:

```bash
cp .env.example .env
```

2. Start infrastructure:

```bash
docker compose up -d
```

3. Install dependencies and migrate:

```bash
npm install
npm run db:push
npm run db:seed
```

4. Run app + worker (two terminals):

```bash
npm run dev
npm run worker
```

5. Sign in with seeded demo user:

- Email: `demo@prooflayer.ai`
- Password: `password123`

## Core API

- `GET /api/claims/:claimId/inspection` — hydrates the right-side inspection panel
- `POST /api/workspaces/:workspaceId/chats/:chatId/stream` — SSE research card streaming
- `POST /api/workspaces/:workspaceId/documents/upload` — document upload init + processing queue

## Architecture

- `src/server/` — services, retrieval pipeline, auth/RBAC, queues
- `src/app/api/` — route handlers
- `worker/` — BullMQ background workers
- `prisma/` — database schema (workspace isolation, retrieval trace, claim inspection cache)
