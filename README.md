# GenMarketing OSS

Clean-room scaffold for a generative marketing product inspired by the source repo and rebuilt without C3 dependencies.

## What is here

- `apps/web`
  A Next.js App Router shell for the main demo routes.
- `apps/api`
  A Fastify API scaffold for campaigns, leads, assets, generation, and jobs.
- `apps/worker`
  A BullMQ worker scaffold for ingest, enrichment, generation, and validation jobs.
- `packages/db`
  A Drizzle-style Postgres schema package with seed and migration placeholders.
- `packages/shared`
  Shared constants, DTOs, and Zod contracts.
- `docs/implementation-plan.md`
  The detailed rebuild plan.
- `docs/architecture.md`
  The architectural decisions and flow notes.

## Recommended stack

- Frontend: Next.js + React + TypeScript
- API: Fastify + TypeScript
- Worker: BullMQ + Redis
- Database: PostgreSQL + Drizzle ORM
- Retrieval: PostgreSQL + `pgvector`
- LLM layer: provider abstraction with OpenAI Responses as the first adapter
- Storage: local filesystem first, S3-compatible later

## Quick start

1. Copy `.env.example` to `.env`.
2. Start Postgres and Redis:

```bash
docker compose up -d
```

3. Install dependencies:

```bash
pnpm install
```

4. Run the workspace apps:

```bash
pnpm dev:web
pnpm dev:api
pnpm dev:worker
```

## Notes

- This workspace is clean-room and does not reuse C3 implementation code.
- It is scaffold-level groundwork, not a finished product.
- I did not run installs or typecheck in this pass.
