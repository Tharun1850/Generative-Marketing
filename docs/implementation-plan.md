# GenMarketing OSS Implementation Plan

## 1. Goal

Rebuild a demoable generative marketing product inspired by the original C3 project as a clean-room OSS application with:

- no C3 runtime
- no C3 type system
- no C3 UI metadata
- no organization-specific platform dependencies
- a stack that one person can understand, run locally, and deploy from a personal GitHub repo

The reconstructed product should cover the core user value from the original repo:

- upload and manage leads
- maintain a knowledge base of reusable marketing assets
- create campaigns with briefs and activities
- configure prompts for different output media
- preview and bulk-generate personalized content
- validate and review generated content
- capture a simple campaign analytics funnel

## 2. Observed Product Behavior From The Original Repo

The source repo centers on a campaign orchestration flow:

1. Create or clone a campaign.
2. Enter a campaign brief: purpose, audience, messaging.
3. Import leads, optionally enrich account/company context.
4. Add campaign activities.
5. Create or edit a prompt template for an output medium.
6. Inject lead tokens, knowledge base references, and media assets.
7. Preview content for one lead or bulk-generate content for many leads.
8. Run validation, review content, approve/edit/export/send.
9. Track a funnel and simple analytics events.

The original UI includes a broader platform shell, but the core product worth reconstructing for an OSS MVP is:

- Dashboard
- Leads
- Accounts
- Campaigns
- Campaign detail
- Prompt editor / content configuration
- Review workspace
- Knowledge base
- Validation/admin basics

## 3. Clean-Room Product Definition

### Product name

`GenMarketing OSS`

### Primary users

- solo founder
- hackathon team
- marketer/operator
- solutions engineer demoing personalized outbound campaigns

### Core product thesis

Use campaign briefs, reusable knowledge assets, and lead/account context to generate personalized email, landing page, and PDF collateral drafts with lightweight review and validation.

## 4. Recommended Stack

### Frontend

- Next.js App Router
- React
- TypeScript
- TanStack Query for server-state fetching and mutations
- Zustand for small client-side editing state
- React Hook Form + Zod for forms
- TipTap for prompt/content rich-text editing

Why:

- Fastest path to a polished hackathon UI.
- Good file-system routing for replacing the old metadata-driven route model.
- Easy SSR/CSR mix for dashboards, editors, and review pages.

### Backend API

- Fastify
- TypeScript
- Zod schemas shared with frontend
- OpenAPI generation via Fastify plugins

Why:

- Small, explicit, easy to reason about.
- Faster to scaffold than Nest while still structured enough for future growth.
- Good fit for job-creation APIs and polling/SSE endpoints.

### Database

- PostgreSQL 16+
- Drizzle ORM

Why:

- Open-source, ubiquitous, cheap, and well understood.
- Strong fit for campaign, lead, prompt, validation, and analytics data.
- Easy to run locally and on nearly any host.

### Retrieval / Vector Store

- `pgvector` extension in PostgreSQL

Why:

- Avoids operating a second persistence system during the hackathon.
- Keeps document chunks, metadata, and vector search in one place.
- Good enough for the MVP knowledge base retrieval loop.

### Jobs / Workers

- BullMQ
- Redis

Why:

- Clean replacement for C3 async actions.
- Good for lead ingest, enrichment, embedding, generation, validation, and export jobs.
- Simple retry/progress model.

### Storage

- Local filesystem storage adapter by default for MVP/demo
- S3-compatible adapter as the production-ready option

Why:

- Filesystem storage removes one service from the local setup.
- The adapter boundary keeps the code portable.
- S3 compatibility can be added later without reworking domain logic.

### LLM / Completion Layer

- Provider abstraction owned by the app
- Default provider: OpenAI Responses API for generation and structured outputs
- Embeddings: OpenAI embeddings API
- Planned follow-up adapters: Ollama, Anthropic, Gemini

Why:

- The app should not be hard-coded to one vendor.
- For a hackathon demo, OpenAI gives the fastest path to strong text quality and structured JSON outputs.
- A provider interface keeps the repo independent even if the first adapter is OpenAI.

### Web Enrichment

- Direct website crawl/scrape via Playwright + Readability/Cheerio
- Optional search adapter later

Why:

- Avoids depending on a paid web search service for MVP.
- Still gives usable company context for enrichment demos.
- Easier to explain than a complex search vendor integration.

### Deployment

- Local: Docker Compose
- Production:
  - `apps/web` on Vercel or any Node host
  - `apps/api` and `apps/worker` as Docker containers on Fly.io, Railway, Render, or a VPS
  - PostgreSQL + Redis managed or self-hosted

Preferred portable production path:

- one personal GitHub repo
- one Docker image for API
- one Docker image for worker
- managed Postgres and Redis
- filesystem or S3 storage

## 5. Full Architecture

```mermaid
flowchart LR
  U["User in Browser"] --> W["Next.js Web App"]
  W --> A["Fastify API"]
  A --> P["PostgreSQL"]
  A --> R["Redis"]
  A --> F["File Storage Adapter"]
  A --> L["LLM Provider Adapter"]
  A --> S["Scrape/Enrichment Adapter"]
  R --> K["BullMQ Worker"]
  K --> P
  K --> F
  K --> L
  K --> S
  P --> V["pgvector"]
```

### Main runtime responsibilities

#### Web app

- dashboard and CRUD screens
- prompt editing and preview workflows
- review/approval UI
- polling and job-status subscription

#### API

- auth/session handling for demo mode
- synchronous CRUD endpoints
- upload orchestration
- job creation and job status endpoints
- analytics aggregation endpoints

#### Worker

- CSV ingest
- enrichment
- asset extraction and embedding
- preview generation
- bulk generation
- validation
- export packaging

#### Database

- system of record for all domain objects
- vector search for knowledge assets and document chunks

#### Storage

- uploaded source documents
- generated HTML/PDF assets
- export bundles

## 6. Replacing C3 Concepts

| C3 Concept | OSS Replacement |
| --- | --- |
| C3 Type system | Drizzle schema + service layer + Zod DTOs |
| UiSdl metadata pages | Next.js routes + React components |
| AsyncAction | BullMQ jobs |
| PromptTemplate.Version | versioned prompt tables |
| GeneratedContent.* records | `generated_contents` table with typed content payloads |
| C3 File / vector store sync | storage adapter + chunking/embedding worker |
| C3 epics | React Query mutations + explicit API endpoints |
| C3 admin configs | editable database-backed settings or static config files |
| Roles/permissions metadata | simple app roles in DB, defer advanced RBAC |

## 7. Setup Instructions

### Local prerequisites

- Node.js 20+
- pnpm 9+
- Docker Desktop or compatible Docker runtime

### Local services

Start local infrastructure:

```bash
cd genmarketing-oss
docker compose up -d
```

This should bring up:

- PostgreSQL with `pgvector`
- Redis

### Environment

Copy and fill environment variables:

```bash
cp .env.example .env
```

Minimum variables for the MVP:

- `DATABASE_URL`
- `REDIS_URL`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_EMBEDDING_MODEL`
- `STORAGE_DRIVER=local`
- `LOCAL_STORAGE_PATH=./data/storage`

### Install and run

```bash
pnpm install
pnpm dev:web
pnpm dev:api
pnpm dev:worker
```

### First-run sequence

1. Run DB migrations.
2. Seed demo organization, user, validation rules, output media templates, and sample campaign data.
3. Upload sample knowledge base files.
4. Upload example leads CSV.
5. Create a campaign and generate previews.

## 8. Step-By-Step Implementation Order

### Phase 0: Foundations

1. Create the monorepo structure.
2. Add shared TypeScript config and workspace scripts.
3. Stand up Docker Compose for Postgres + Redis.
4. Add environment management and local README docs.

### Phase 1: Shared Contracts

1. Define shared enums:
   - output media type
   - campaign status
   - activity status
   - generation job status
   - validation status
2. Define shared DTOs:
   - campaign create/update
   - lead import spec
   - prompt template create/update
   - preview request
   - generation request
   - review payload

### Phase 2: Data Model And Persistence

1. Define tables in `packages/db`.
2. Add migrations.
3. Add seed scripts for demo data.
4. Add repositories or query helpers for the main aggregates.

### Phase 3: API Skeleton

1. Boot Fastify.
2. Add health route.
3. Add OpenAPI wiring.
4. Add route modules by domain.
5. Add request validation and consistent error handling.

### Phase 4: Worker Skeleton

1. Add BullMQ connection and queue names.
2. Add workers for:
   - ingest
   - enrich
   - embed
   - preview
   - generate
   - validate
   - export
3. Add progress updates and retry policies.

### Phase 5: Lead And Asset Ingest

1. CSV lead upload parser.
2. Column mapping and validation.
3. Upsert accounts and leads.
4. Asset upload.
5. Text extraction and chunk creation.
6. Embedding generation and `pgvector` indexing.

### Phase 6: Campaign Authoring

1. Campaign CRUD.
2. Campaign brief authoring.
3. Activity CRUD.
4. Prompt template CRUD and versioning.

### Phase 7: Prompt Orchestration

1. Lead token replacement.
2. Asset mention insertion and retrieval grounding.
3. Prompt preview generation for a single lead.
4. Prompt version snapshots before bulk generation.

### Phase 8: Generation Pipeline

1. Preview job.
2. Bulk generation job.
3. Content persistence.
4. Citation metadata capture.
5. Generation failure tracking.

### Phase 9: Validation And Review

1. Validation rule store.
2. Validation worker.
3. Validation summary aggregation.
4. Review and approval actions.
5. Export to CSV/HTML/PDF.

### Phase 10: Analytics

1. Event ingestion model.
2. Dashboard summary queries.
3. Simple funnel widgets.
4. Seed/demo events for the hackathon demo.

### Phase 11: Frontend

1. Dashboard
2. Leads pages
3. Knowledge base pages
4. Campaign list/detail
5. Prompt editor
6. Review workspace
7. Analytics widgets

### Phase 12: Polish

1. Demo seed command
2. Better loading states
3. Example CSV and example assets
4. Export flows
5. Deployment docs

## 9. Data Models

These are the recommended core tables. JSON columns are acceptable in the MVP where flexibility matters more than normalization.

### `users`

- `id`
- `email`
- `name`
- `role`
- `organization_id`
- `created_at`
- `updated_at`

### `organizations`

- `id`
- `name`
- `slug`
- `created_at`
- `updated_at`

### `campaigns`

- `id`
- `organization_id`
- `name`
- `description`
- `status`
- `campaign_type`
- `campaign_subtype`
- `tone`
- `start_date`
- `end_date`
- `actual_cost`
- `budgeted_cost`
- `created_by`
- `created_at`
- `updated_at`

### `campaign_briefs`

- `id`
- `campaign_id`
- `purpose`
- `target_audience`
- `key_messaging`
- `brand_notes`
- `created_at`
- `updated_at`

### `campaign_activities`

- `id`
- `campaign_id`
- `name`
- `activity_type`
- `output_media_type`
- `position`
- `status`
- `created_at`
- `updated_at`

### `accounts`

- `id`
- `organization_id`
- `name`
- `website`
- `industry`
- `industry_subsector`
- `revenue_band`
- `employee_band`
- `region`
- `headquarters`
- `city`
- `state`
- `country`
- `enrichment_status`
- `last_enriched_at`
- `created_at`
- `updated_at`

### `leads`

- `id`
- `organization_id`
- `account_id`
- `first_name`
- `last_name`
- `display_name`
- `job_title`
- `job_function`
- `email`
- `phone`
- `city`
- `state`
- `country`
- `website`
- `status`
- `source_system`
- `source_system_id`
- `email_opt_out`
- `do_not_call`
- `lead_owner_id`
- `created_at`
- `updated_at`

### `lead_campaigns`

- `id`
- `lead_id`
- `campaign_id`
- `current_activity_id`
- `membership_status`
- `entered_at`
- `exited_at`

### `assets`

- `id`
- `organization_id`
- `name`
- `asset_type`
- `storage_key`
- `mime_type`
- `source_url`
- `text_content`
- `metadata_json`
- `created_by`
- `created_at`
- `updated_at`

### `asset_tags`

- `id`
- `organization_id`
- `label`
- `created_at`

### `asset_tag_links`

- `asset_id`
- `tag_id`

### `asset_attribute_links`

- `id`
- `asset_id`
- `attribute_key`
- `attribute_value`

### `prompt_templates`

- `id`
- `campaign_id`
- `activity_id`
- `output_media_type`
- `is_validation_enabled`
- `current_version_id`
- `created_at`
- `updated_at`

### `prompt_versions`

- `id`
- `prompt_template_id`
- `parent_version_id`
- `template_string`
- `configuration_json`
- `model_settings_json`
- `output_template_json`
- `asset_slot_content_json`
- `lead_variables_json`
- `knowledge_refs_json`
- `validation_summary_json`
- `created_by`
- `created_at`

### `generated_contents`

- `id`
- `campaign_id`
- `activity_id`
- `lead_id`
- `lead_campaign_id`
- `prompt_version_id`
- `generation_job_id`
- `output_media_type`
- `content_status`
- `subject`
- `body_markdown`
- `body_html`
- `structured_json`
- `citation_json`
- `validation_score`
- `validation_summary_json`
- `user_approved`
- `approved_at`
- `export_status`
- `created_at`
- `updated_at`

### `generation_jobs`

- `id`
- `organization_id`
- `campaign_id`
- `activity_id`
- `prompt_version_id`
- `job_type`
- `status`
- `requested_by`
- `input_json`
- `progress_json`
- `error_json`
- `started_at`
- `completed_at`
- `created_at`

### `validation_rules`

- `id`
- `organization_id`
- `name`
- `target_type`
- `severity`
- `rule_kind`
- `prompt_text`
- `is_enabled`
- `created_at`
- `updated_at`

### `validation_results`

- `id`
- `target_type`
- `target_id`
- `job_id`
- `status`
- `overall_score`
- `summary_json`
- `created_at`

### `analytics_events`

- `id`
- `organization_id`
- `campaign_id`
- `activity_id`
- `lead_id`
- `generated_content_id`
- `event_type`
- `source_platform`
- `occurred_at`
- `attributes_json`

### `web_sources`

- `id`
- `account_id`
- `lead_id`
- `url`
- `title`
- `snippet`
- `summary`
- `published_at`
- `fetched_at`
- `is_archived`

### `document_chunks`

- `id`
- `asset_id`
- `chunk_index`
- `text_content`
- `token_count`
- `metadata_json`
- `embedding`
- `created_at`

## 10. Major Backend Services

### 10.1 Auth And Demo Session Service

Responsibilities:

- demo login
- organization scoping
- basic role checks

MVP note:

- keep auth lightweight
- a single demo org + seeded admin user is enough

### 10.2 Lead Ingestion Service

Responsibilities:

- parse CSV
- validate required fields
- map columns to lead/account data
- dedupe by email/account name
- enqueue enrichment if requested

### 10.3 Account Enrichment Service

Responsibilities:

- crawl company website
- summarize company/about/use case material
- store enrichment notes and sources

### 10.4 Asset / Knowledge Base Service

Responsibilities:

- upload text/image/file assets
- manage tags and filtering attributes
- extract text
- chunk and embed documents
- retrieve relevant passages for generation

### 10.5 Campaign Service

Responsibilities:

- campaign CRUD
- brief CRUD
- lead membership
- activity CRUD
- status summaries

### 10.6 Prompt Template Service

Responsibilities:

- create prompt templates per activity/output type
- store version history
- compute prompt previews
- track validation readiness

### 10.7 Retrieval Service

Responsibilities:

- vector search against `document_chunks`
- select relevant knowledge assets
- return chunk references for citations

### 10.8 Generation Service

Responsibilities:

- build lead-specific prompt inputs
- call the LLM provider
- store output and citations
- manage preview vs bulk generation

### 10.9 Validation Service

Responsibilities:

- run reusable validation rules
- call lightweight model checks where needed
- aggregate category results and suggestions

### 10.10 Review And Export Service

Responsibilities:

- approve or edit generated content
- export email CSV
- export landing page HTML
- export PDF collateral

### 10.11 Analytics Service

Responsibilities:

- store events
- calculate dashboard metrics and funnel summaries
- support demo-mode seeded performance data

## 11. API Endpoints

Namespace all routes under `/api/v1`.

### Health And System

- `GET /health`
- `GET /ready`
- `GET /openapi.json`

### Demo Auth

- `POST /auth/demo-login`
- `GET /auth/session`

### Campaigns

- `GET /campaigns`
- `POST /campaigns`
- `GET /campaigns/:campaignId`
- `PATCH /campaigns/:campaignId`
- `POST /campaigns/:campaignId/clone`
- `GET /campaigns/:campaignId/status-summary`

### Campaign Briefs

- `GET /campaigns/:campaignId/brief`
- `PUT /campaigns/:campaignId/brief`

### Campaign Activities

- `GET /campaigns/:campaignId/activities`
- `POST /campaigns/:campaignId/activities`
- `PATCH /campaign-activities/:activityId`
- `DELETE /campaign-activities/:activityId`

### Leads

- `GET /leads`
- `POST /leads`
- `GET /leads/:leadId`
- `PATCH /leads/:leadId`
- `DELETE /leads/:leadId`
- `POST /leads/import-csv`

### Campaign Lead Membership

- `GET /campaigns/:campaignId/leads`
- `PUT /campaigns/:campaignId/leads`
- `POST /campaigns/:campaignId/leads/enrich`

### Accounts

- `GET /accounts`
- `GET /accounts/:accountId`
- `PATCH /accounts/:accountId`
- `POST /accounts/:accountId/enrich`

### Knowledge Base / Assets

- `GET /assets`
- `POST /assets/upload`
- `POST /assets`
- `GET /assets/:assetId`
- `PATCH /assets/:assetId`
- `DELETE /assets/:assetId`
- `GET /asset-tags`
- `POST /asset-tags`

### Prompt Templates

- `GET /activities/:activityId/prompt-template`
- `POST /activities/:activityId/prompt-template`
- `PATCH /prompt-templates/:promptTemplateId`
- `POST /prompt-templates/:promptTemplateId/versions`
- `POST /prompt-templates/:promptTemplateId/preview`
- `POST /prompt-templates/:promptTemplateId/generate`

### Generated Content

- `GET /generated-content`
- `GET /generated-content/:generatedContentId`
- `PATCH /generated-content/:generatedContentId`
- `POST /generated-content/:generatedContentId/approve`
- `POST /generated-content/:generatedContentId/export`

### Validation

- `GET /validation-rules`
- `POST /validation-rules`
- `PATCH /validation-rules/:ruleId`
- `POST /generated-content/:generatedContentId/validate`

### Jobs

- `GET /jobs`
- `GET /jobs/:jobId`
- `POST /jobs/:jobId/cancel`
- `GET /jobs/:jobId/events`

### Analytics

- `GET /analytics/dashboard`
- `GET /analytics/campaigns/:campaignId/funnel`
- `POST /analytics/events`

## 12. Frontend Screens

### 12.1 Dashboard

Purpose:

- show active campaigns
- show recent generation jobs
- show lead and asset counts
- show a simple funnel

### 12.2 Leads

Purpose:

- import CSV
- inspect and edit leads
- trigger enrichment

Subscreens:

- leads table
- import modal
- lead detail drawer/page

### 12.3 Accounts

Purpose:

- inspect company context
- review enrichment output

### 12.4 Knowledge Base

Purpose:

- upload files
- create text snippets
- tag/filter assets
- inspect extracted content

### 12.5 Campaign List

Purpose:

- create, clone, filter, and open campaigns

### 12.6 Campaign Detail

Purpose:

- manage brief
- manage leads
- manage activities
- inspect generation status

Tabs:

- Overview
- Leads
- Activities
- Generated Content
- Analytics

### 12.7 Prompt Editor

Purpose:

- edit campaign/activity prompt
- insert lead variables
- attach knowledge references
- configure output template
- preview content

### 12.8 Review Workspace

Purpose:

- review generated drafts by lead
- inspect validation
- edit, approve, export

### 12.9 Validation Rules

Purpose:

- manage a small set of reusable validation rules

### 12.10 Settings

Purpose:

- environment info
- provider config status
- demo reset

## 13. User Journeys

### Journey A: Upload leads and create a campaign

1. User opens Leads.
2. Uploads CSV.
3. Sees imported leads and account grouping.
4. Creates a new campaign.
5. Fills purpose, audience, and key messaging.
6. Adds selected leads to the campaign.

### Journey B: Upload knowledge assets and create a prompt

1. User opens Knowledge Base.
2. Uploads a PDF and one text snippet.
3. Tags the assets.
4. Opens campaign activity prompt editor.
5. Inserts lead variables and knowledge references.
6. Saves a prompt version.

### Journey C: Generate previews and bulk content

1. User selects one lead and runs preview.
2. Reviews output quality and citations.
3. Adjusts prompt wording.
4. Starts bulk generation for all campaign leads.
5. Watches job progress.

### Journey D: Validate and export

1. User opens Review.
2. Filters to flagged content.
3. Reads validation summary.
4. Approves or edits content.
5. Exports CSV/HTML/PDF demo assets.

## 14. MVP Demo Scope

Keep for MVP:

- demo auth
- CSV lead import
- account grouping
- knowledge base upload for text/PDF
- campaign brief
- one or more campaign activities
- one prompt template per activity
- preview generation
- bulk generation
- validation summary
- review/approve/edit
- export to CSV/HTML/PDF
- simple analytics summary

Nice-to-have if time permits:

- website enrichment
- landing page editor
- PDF export polish
- richer analytics charts

## 15. Defer Until After The Demo

- CRM sync with Salesforce/HubSpot/Marketo
- live email sending
- advanced segmentation and journey automation
- multi-tenant RBAC
- workflow agents and autonomous planners
- full search/history/workflow platform shell
- browser automation for web scrape beyond simple crawl
- complex benchmark admin
- event ingestion from marketing platforms

## 16. Personal GitHub Repo Structure

```text
genmarketing-oss/
  apps/
    api/
    web/
    worker/
  packages/
    db/
    shared/
  docs/
    architecture.md
    implementation-plan.md
  scripts/
    seed-demo.ts
  docker-compose.yml
  package.json
  pnpm-workspace.yaml
  tsconfig.base.json
  .env.example
```

Guidelines:

- keep one repo
- keep all domain contracts in `packages/shared`
- keep DB schema and migrations in `packages/db`
- keep React UI isolated in `apps/web`
- keep async processing in `apps/worker`
- keep API thin and explicit in `apps/api`

## 17. Recommended Hackathon Demo Script

1. Start with a seeded dashboard.
2. Upload a sample leads CSV.
3. Show a knowledge base upload.
4. Create a campaign brief.
5. Add an email activity.
6. Open the prompt editor and show lead tokens plus KB grounding.
7. Generate one preview.
8. Bulk-generate for several leads.
9. Open review, show validation, approve a draft.
10. Export results and show the analytics funnel.

## 18. Definition Of Done For The Rebuild

The OSS reconstruction is demo-ready when:

- local setup works with documented steps
- a user can import leads
- a user can upload KB assets
- a user can create a campaign and an activity
- a user can save prompt versions
- previews and bulk generation produce persisted drafts
- validation and review work end-to-end
- at least one export path works
- the repo is understandable enough for another hacker to continue building it
