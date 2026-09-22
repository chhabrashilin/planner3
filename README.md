# FounderMatch

FounderMatch helps startup founders find collaborators through professional profiles, private like/pass decisions, and mutual-interest matches. It is for people who want to compare interests and complementary skills before starting a conversation. A match unlocks email contact; the app does not pretend to provide chat or AI.

## Functionality

- Register, sign in, restore a session, and revoke it on sign-out.
- Edit a professional profile and private discovery preferences.
- Filter by industry/stage, browse ranked batches, and record private decisions.
- See mutual matches and open an email introduction.
- Accessible labeled forms, mobile layouts, explicit loading/errors, and retryable failed decisions.

## Architecture and choices

React and TypeScript handle routes, form drafts, and session UI. Vite builds static assets. Express serves the API and production assets from one origin. Shared Zod schemas validate writes. The MongoDB driver exposes explicit queries without a second model-validation layer.

MongoDB is retained from the prototype to preserve account identities and data. Each unordered founder pair has one relationship document: both decisions and the derived match state update atomically. Revocable opaque sessions use HttpOnly cookies; no JWT secret or browser token storage is needed. Matching is a documented weighted heuristic, not machine learning.

```mermaid
flowchart LR
  Browser["React browser app"] -->|same-origin JSON + cookie| API["Express: validation and authorization"]
  API --> Services["Profile, discovery and decision services"]
  Services --> Mongo["MongoDB: founders, relationships, sessions"]
  API --> Static["Built static assets"]
```

## Repository

| Path       | Responsibility                                                            |
| ---------- | ------------------------------------------------------------------------- |
| client/src | Routes, session provider, API client, shared card and styles              |
| shared     | Runtime contracts, derived TypeScript types, stage constants              |
| server     | HTTP application, sessions, services, scoring, persistence and migrations |
| tests      | Domain, real MongoDB/HTTP integration, and browser journeys               |
| scripts    | Browser-test server and bundle measurement                                |
| docs       | Audit, architecture, deployment, measurements and interview guide         |

## Local setup

Use Node.js 22.14+ (Node 22 LTS is used in CI and Docker), npm, and Docker or MongoDB 7+.

```sh
npm ci
cp .env.example .env
docker compose up -d db
npm run db:migrate
npm run dev
```

Open **http://localhost:3000**. The API listens on port 5000; Vite proxies API requests. In PowerShell, use `Copy-Item .env.example .env`; if PowerShell blocks npm scripts, invoke `npm.cmd`.

If using an existing MongoDB installation, skip Compose and set its URI in .env. Database connection failures stop startup. There is no temporary-database fallback.

Optional fixtures: set DEMO_PASSWORD to at least 12 characters, then run `npm run db:seed`. Four clearly fictional accounts are created, including `aarav@example.test` and `maya@example.test`. Existing accounts are unchanged; seeding never resets their password. Production seeding is disabled.

## Environment

| Variable              | Meaning                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| MONGODB_URI           | Required durable MongoDB URI including database name                                                          |
| APP_ORIGIN            | Exact browser origin, no path/trailing slash; defaults to http://localhost:3000; HTTPS required in production |
| NODE_ENV              | development (default), test, or production; controls secure cookie/HSTS behavior                              |
| PORT                  | API port; defaults to 5000                                                                                    |
| TRUST_PROXY           | 0 (default), or 1 only behind exactly one trusted reverse proxy                                               |
| DEMO_PASSWORD         | Optional; required only for development fixture seeding                                                       |
| MONGOMS_SYSTEM_BINARY | Optional test-only path to an installed mongod binary                                                         |

The production app and API must share an origin. Restrict backend ingress to the trusted proxy when TRUST_PROXY=1. Never commit .env.

## Commands and verification

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
```

`npm run check` runs formatting, lint, type checks, domain/integration tests and production build. Browser tests use their own temporary database and server on port 5100; they do not touch .env's database. They require a built client and Chromium. MongoDB test binaries download on first use unless MONGOMS_SYSTEM_BINARY is supplied.

For a local production-bundle preview, set APP_ORIGIN=http://localhost:5000 while keeping NODE_ENV=development, then run `npm run build` and `npm start`. Production deployments require HTTPS and NODE_ENV=production.

## Database and deployment

Run `npm run db:migrate` before startup. For prototype data, stop the old application and take a backup first. The migration normalizes profiles/emails, repairs unhashed legacy seed passwords, and converts relationship arrays into unique pair documents. It preserves founder IDs. Read the exact compatibility and rollback notes in [architecture](docs/architecture.md).

[Deployment instructions](docs/deployment.md) cover the container image, migration release step, durable MongoDB, HTTPS proxy, health checks, backup and rollback. Nothing has been deployed to a public service by this repository change.

## Engineering evidence

See [audit](docs/audit.md), [architecture and decisions](docs/architecture.md), [performance measurements](docs/performance.md), and [rebuild report and interview guide](docs/rebuild-report.md). CI checks installation, formatting, lint, types, tests, browser journeys, dependency advisories and the container build.

## Limits

This is a single-instance application with process-local rate limits. Discovery ranks within batches, not globally. Decisions are final; there is no undo/unmatch. There is no email verification, password recovery, account deletion, moderation or chat. Those are product work before a broad public launch. A controlled demo can be deployed with the documented configuration; no production traffic or scalability claims are made.
