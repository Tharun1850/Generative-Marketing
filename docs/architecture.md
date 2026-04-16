# Architecture Notes

## Core decisions

### Decision 1: Keep relational data and vector search in Postgres

Reason:

- one database is easier to operate during a hackathon
- campaign and retrieval metadata stay close together
- `pgvector` is sufficient for the MVP

### Decision 2: Replace async platform jobs with BullMQ

Reason:

- explicit queueing model
- clear retries and progress reporting
- easy replacement for background content generation and validation

### Decision 3: Use a provider abstraction for LLM calls

Reason:

- prevents the app from inheriting a new vendor lock-in
- keeps demo velocity high with a strong default adapter
- allows future local-model support

### Decision 4: Default to local storage in dev

Reason:

- fewer moving parts
- easier first-time setup
- production object storage can be added behind the same interface

## Domain flow

```mermaid
sequenceDiagram
  participant User
  participant Web
  participant API
  participant Worker
  participant DB
  participant LLM

  User->>Web: Create campaign and activity
  Web->>API: Save campaign brief and prompt template
  API->>DB: Persist campaign + prompt version
  User->>Web: Request preview
  Web->>API: POST preview
  API->>DB: Create generation job
  API->>Worker: Enqueue preview job
  Worker->>DB: Fetch lead + prompt + knowledge chunks
  Worker->>LLM: Generate structured content
  Worker->>DB: Save generated content + citations + validation summary
  Web->>API: Poll job/content status
  API->>DB: Return latest content
```

## Output media model

The original product treated email, webpage, and PDF as distinct output media with shared orchestration. Keep that pattern:

- shared prompt template lifecycle
- media-specific rendering/post-processing
- shared validation and review workflow

Use:

- `EMAIL` -> subject + HTML/body
- `WEBPAGE` -> structured sections + rendered HTML
- `PDF` -> structured sections + rendered HTML-to-PDF pipeline

## Prompt versioning model

Rules:

- one prompt template root per campaign activity and media type
- immutable saved versions
- preview and generation always reference a specific version
- edits after bulk generation create a new version, not an in-place mutation

## Job model

Queues:

- `ingest`
- `enrich`
- `embed`
- `preview`
- `generate`
- `validate`
- `export`

Each job should record:

- requested input
- status
- progress
- started/completed timestamps
- failure payload

## Storage model

Storage namespaces:

- `uploads/` for source assets
- `generated/` for HTML/PDF artifacts
- `exports/` for downloadable bundles

## Validation model

Validation should be lightweight in the MVP:

- rule metadata in the database
- deterministic checks for placeholders, empty fields, and missing tokens
- model-assisted checks for tone, CTA clarity, toxicity, and personalization quality

## Analytics model

For the demo, analytics can be seeded and partially simulated.

Track:

- emails generated
- approvals
- exports
- opens/clicks/replies as imported or mocked events
- funnel counts at campaign level
