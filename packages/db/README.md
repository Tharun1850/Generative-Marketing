# @genmarketing/db

Typed PostgreSQL schema definitions for the GenMarketing OSS scaffold.

## What is here

- Drizzle ORM schema files split by domain
- `drizzle.config.ts` for later migration generation
- A placeholder migration folder to make the package structure explicit

## Notes

- The schema is intentionally conservative and migration-friendly.
- Retrieval storage is represented with Postgres tables first, with `pgvector`-style embeddings left as a later extension point.
- The package depends on `@genmarketing/shared` so the API, worker, and database layer share the same enums and DTO vocabulary.
