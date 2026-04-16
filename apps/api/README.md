# @genmarketing/api

Fastify API skeleton for the GenMarketing OSS build.

## Included

- environment loader
- OpenAPI plugin scaffold
- health route
- campaign, lead, asset, generation, and job route modules
- clean extension points for database and queue integration

## Run shape

This package is designed to run with:

- `DATABASE_URL`
- `REDIS_URL`
- `LLM_PROVIDER`
- `LLM_BASE_URL`
- `LLM_API_KEY`
- `LLM_MODEL`
- `STORAGE_DRIVER`

The real persistence and queue wiring can be added without changing the route module layout.
