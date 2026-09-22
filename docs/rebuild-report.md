# Rebuild report

Verified September 22, 2026. This is an implemented and locally verified reconstruction, not a claim of public deployment or large-scale production usage.

## 1. Original state

The prototype mixed unvalidated API writes, localStorage JWT authentication, duplicated relationship histories and client animation state. Discovery loaded every founder and leaked private account data. Concurrent likes could miss matches. Failed requests still advanced the UI. Database failures silently replaced durable data with temporary storage. Seed deleted all accounts and bypassed password hashing. There were no tests, migrations, CI or production container.

The original files and pre-existing working-tree changes were inspected before replacement. The full findings are in [audit.md](audit.md).

## 2. Product definition

FounderMatch is a professional collaborator-discovery application for startup founders. Users register, describe their company and strengths, browse profiles, privately like or pass, and contact mutually interested founders by email. Compatibility is a transparent heuristic, not AI.

## 3. Preserved, rewritten and deleted

Preserved: the founder/profile concept, stage/industry/skill/goal factors, private preferences, like/pass semantics, mutual matches and MongoDB identities. Existing valid website/LinkedIn fields survive migration.

Rewritten: all frontend screens and styles, authentication, API contracts, persistence access, ranking boundaries, relationship storage, seed, migration, build and documentation.

Deleted: CRA configuration and nested manifests/lockfile/dependencies, JavaScript prototype routes/models, duplicate forms/styles, socket server and client dependencies, JWT dependency, Axios, Mongoose, spring/gesture/motion dependencies, obsolete setup instructions, unused image/Twitter/distance fields and generated legacy build output. No compatibility-wrapper stack was retained.

## 4. Architecture

- Frontend: React, TypeScript, Router and Vite; shared card, session provider, one fetch client, URL filters and route-local data. The profile editor is lazy-loaded.
- Backend: Express modular monolith; middleware handles HTTP concerns; services implement profile/discovery/matching behavior; a pure function scores profiles.
- Database: MongoDB founders, canonical relationship pairs, hashed opaque sessions and migration records.
- Integrations: no external API dependency. Email contact opens the user's mail client.
- Deployment: one non-root Node container, durable MongoDB and a same-origin HTTPS proxy.

See [architecture.md](architecture.md) for flows, indexes, boundaries and eight architectural decisions.

## 5. Major decisions and alternatives

A canonical pair is the atomic matching boundary, replacing duplicated per-account arrays. This avoids cross-document transactions without weakening match consistency. MongoDB was retained rather than introducing a SQL migration; its unique keys and validators enforce the key pair invariants.

Opaque sessions provide immediate revocation and avoid browser-readable tokens; JWT verification's saved lookup did not justify revocation complexity. URL/local state is enough for these screens, so no global client cache was introduced. Batch-local ranking bounds application work and is disclosed in the UI. Sockets, queues, Redis and microservices would add work without supporting an implemented requirement.

## 6. Performance

Final emitted JavaScript, measured with Node zlib:

| Payload                     | Original | Rebuilt |
| --------------------------- | -------: | ------: |
| Initial JS, raw bytes       |  294,004 | 197,116 |
| Initial JS, gzip bytes      |   96,470 |  64,912 |
| Lazy profile JS, raw bytes  |     none |  87,339 |
| Lazy profile JS, gzip bytes |     none |  25,474 |
| All JS, summed gzip bytes   |   96,470 |  90,386 |

Initial gzip JavaScript decreased by 32.7%; all chunks together decreased by 6.3%. CSS is excluded from these JS numbers. The new profile page pays an additional chunk request when first opened. Runtime schema validation is useful code, so it was split rather than removed to inflate the size improvement.

The original client alone had 1,499 lockfile entries; the replacement single root lockfile has 383 entries for the entire app/toolchain. These are lockfile entries, not production package counts.

Profile save requires one request instead of two. Discovery transfers at most 61 candidate records from MongoDB into Node and scores at most 60 per page, instead of hydrating/ranking the entire founder population. Query scanning is not guaranteed constant-time; there is no unmeasured latency claim.

The original build completed but its exact timing was not recoverable. No build-time percentage improvement is claimed. See [performance.md](performance.md) for reproduction and limits.

## 7. Database improvements

Unique normalized emails; unique canonical pair IDs; database pair consistency validation; bounded profile arrays; stage/industry and participant/match indexes; session TTL index plus direct expiry checks; offline restartable migration; non-destructive fixture seeding. Legacy matches take precedence over contradictory decisions. Startup refuses a database without the migration marker.

MongoDB has no foreign keys. The service validates targets; account deletion is not implemented. Legacy rollback requires the pre-migration backup.

## 8. Frontend improvements

Consistent responsive layout, semantic navigation, labeled forms, keyboard focus, minimum control sizes, plain-text statuses, specific empty states, retry controls, route error fallback, server-confirmed decisions and timeout/cancellation support. Registration asks for essentials; profile editing happens after account creation. Failed decisions retain the card. Saved profiles update session context without an extra GET. Normal journeys are checked for page and console errors.

## 9. Backend improvements

Strict shared request validation, explicit public/private response shapes, bounded cursor pages, atomic idempotent decisions, ownership enforcement, consistent safe errors and static SPA routing. Authentication middleware adds a session/account read; service-level match listing uses one pair query and one batched founder query.

API summary:

| Method | Endpoint               | Behavior                                            |
| ------ | ---------------------- | --------------------------------------------------- |
| POST   | /api/auth/register     | Create account and cookie session                   |
| POST   | /api/auth/login        | Validate credentials and rotate current session     |
| POST   | /api/auth/logout       | Revoke current session                              |
| GET    | /api/auth/me           | Current user, or null for anonymous/expired session |
| PUT    | /api/founders/profile  | Replace authenticated user's profile/preferences    |
| GET    | /api/founders/discover | Ranked batch with optional industry/stage/after     |
| POST   | /api/decisions/:id     | Save like/pass; repeated identical writes are safe  |
| GET    | /api/matches           | Mutual contacts, with optional after cursor         |
| GET    | /api/health            | Process liveness                                    |
| GET    | /api/ready             | Database readiness                                  |

Errors use an error string and, for application errors, requestId. Expected validation/auth/conflict failures use 400/401/403/404/409; unexpected exceptions return a generic 500. The bootstrap endpoint returns null for anonymous visits rather than a normal-page console error.

## 10. Security

Bcrypt cost 12, strict credentials and profile schemas, unknown-account password comparison, opaque random session tokens stored only as hashes, production Secure/HttpOnly/__Host cookies, direct expiry enforcement, logout revocation, mutation Origin/header/content-type checks, no permissive CORS, API/auth throttles, Helmet headers, safe link protocols, no arbitrary private profile endpoint, no request-body/credential logging, and production configuration validation.

Final npm audit reported zero advisories across installed production and development dependencies. This is a point-in-time advisory result, not a guarantee that all security defects are impossible.

## 11. Testing and verified results

- npm run check: formatting, lint, strict type check, **10 domain/API/database tests**, production build; passed.
- npm run test:e2e: **4 Chromium journeys**, desktop and mobile; passed.
- npm audit: **0 vulnerabilities**.
- Docker build: clean npm ci, compiled server/client, pruned non-root runtime; passed.
- Container smoke: production cookie flags, account creation, profile update, readiness, SPA direct navigation, durable session/profile after database restart and app image replacement, and revoked-cookie rejection; passed.
- Docker health state after restart: healthy.
- git diff --check: passed.

Meaningful tests cover scoring properties, schema normalization/rejections, configuration failure, injection-shaped input, duplicate emails, profile ownership, discovery privacy, concurrent likes, idempotency/conflicts, passing, pagination, expiry before TTL cleanup, seed idempotency, plaintext legacy seed repair, conflicting legacy decisions, pair database validation, browser persistence/filtering/logout/login, and failed-decision recovery.

Local domain/integration tests used a real temporary mongod process, with a cached MongoDB 6 binary available on this Windows machine. Clean CI defaults to MongoDB 7.0.24. The deployed-container smoke used MongoDB 7.0. Browser tests currently cover Chromium, including mobile emulation; they are not Safari/Firefox certification.

## 12. Reliability and observability

JSON request logs carry generated request IDs, methods, paths, statuses and durations. Unexpected server failures log error type and stack locations; response bodies omit internals. Readiness pings the database with a deadline. Database/fetch/request timeouts and bounded shutdown are configured. Sessions and profiles survive app restarts. Database outages fail instead of switching to fake persistence.

## 13. Developer experience

One manifest/lockfile and documented commands. Shared contract types, separated frontend/server/shared directories, explicit environment schema, migration/seed tools, useful tests, one formatting/lint convention and CI. Old nested node_modules were removed to prevent local/container dependency drift.

## 14. Deployment

Exact clone-to-container, environment, release migration, HTTPS proxy, health verification, backup and rollback commands are in [deployment.md](deployment.md). The runtime image was built and run locally. There is no public URL or production deployment claim.

## 15. External configuration

Provide hosting and registry access, a durable MongoDB account/URI, application and migration credentials, domain/DNS, TLS termination, backups and an operational owner. No AI/email API key is required. The local workspace uses the documented Compose database; it is not a public service.

## 16. Known limitations

Single application replica; process-local rate limits; batch-local ranking and potentially expensive late discovery scans; no match undo/unmatch; no email verification, password recovery, account deletion, moderation, in-app chat, notifications, photo upload or geospatial search. Matching weights are not empirically validated. Profile edits use last-write-wins across tabs. No production traffic, coverage percentage, throughput, uptime or cost-savings claims exist.

These are explicit limits, not fake finished buttons. A controlled demo is supportable; broad public launch needs the account/abuse lifecycle features first. No architecture is “perfect,” and this project is not represented as having been built by a large company.

## 17. Three-to-five-minute demo

1. **0:00–0:40**: State the problem and show registration. Explain that the app connects founders, and email remains private until mutual interest.
2. **0:40–1:30**: Edit company, skills and preferences; save and refresh to demonstrate persistence.
3. **1:30–2:20**: Filter discovery; explain the score as a weighted rule and the batch-ranking tradeoff. Like one profile and pass another.
4. **2:20–3:10**: Use a second browser session to reciprocate. Show the same mutual match and email contact in both accounts.
5. **3:10–4:00**: Show the concurrent-like test and pair schema. Explain why one atomic record avoids drift.
6. **4:00–4:40**: Show CI commands, Docker health, and the measured initial-bundle reduction. End with an honest limitation and next step.

Use fresh local demo accounts for repeatable decisions; decisions are final. Do not send real emails as part of the demo.

## 18. Architecture preparation

Be able to draw browser -> transport -> service -> MongoDB, identify who owns every kind of state, explain the unordered pair key, reason about simultaneous writes and lost responses, distinguish session expiry from TTL cleanup, explain CSRF controls independently of SameSite, describe pagination versus ranking order, and outline migration backup/rollback and a one-instance deployment.

## 19. Difficult interview questions and answers

**1. What happens when both founders like at exactly the same time?**  
Both writes target the same canonical pair. MongoDB serializes each atomic update pipeline. Each sets only its own absent decision; the later operation sees both likes and derives matched=true. A concurrent upsert duplicate-key race retries against the winning record.

**2. Is the decision endpoint exactly-once?**  
No network endpoint can promise that a caller always knows whether a timed-out request committed. The endpoint is idempotent for identical decisions and preserves matchedAt, so retrying after a lost response is safe. A conflicting later decision gets 409.

**3. Why no multi-document transaction?**  
The invariant is entirely in one relationship record. Profile existence is checked separately, but there is no concurrent deletion workflow. If deletion is added, its interaction with relationships must be designed explicitly; the present design does not silently promise referential integrity.

**4. Can a user discover someone else's email or private likes by guessing an ID?**  
There is no general account-by-ID endpoint. Discovery projects public fields, and profile writes use the session identity. Match listing filters by the authenticated participant and matched flag before returning the counterpart's email.

**5. Does SameSite=Lax alone prevent CSRF?**  
It is defense in depth, not the only guard. Every mutation requires an exact configured Origin, JSON and a custom header; no cross-origin CORS permission is granted. The rule applies to login/logout too. A same-origin XSS would still act as the user, which is why escaping, URL validation and CSP also matter.

**6. Why hash random session tokens with SHA-256 rather than bcrypt?**  
A 256-bit random secret has sufficient entropy against offline guessing. Fast hashing is appropriate for lookup and prevents database token hashes from directly acting as cookies. Human passwords have low entropy and need bcrypt's work factor.

**7. If MongoDB TTL cleanup is delayed, is an expired session valid?**  
No. Every session query requires expiresAt > now. TTL is storage cleanup, not the authorization clock. Logout deletes the record immediately.

**8. How do you paginate a list sorted by a changing compatibility score?**  
Database retrieval uses stable ObjectId order and returns a cursor from that order, then the bounded batch is score-sorted for display. There is no promise of global score ordering or a snapshot across profile changes. A globally ranked feed would need a different candidate/index design.

**9. Have you eliminated all full scans and all N+1 behavior?**  
No sweeping claim is made. Discovery's pair join uses the indexed key but can examine many candidates after heavy exclusions. Node receives a bounded set. Match pages use a batched founder query rather than per-row application queries. Query plans and workload measurements would drive the next optimization.

**10. What fails when you run multiple app replicas?**  
MongoDB-backed sessions and pair writes still work, but process-local rate limits become inconsistent and easier to bypass. The documented deployment is one instance. A shared limiter or trusted edge throttling must precede horizontal scaling.

**11. How do you roll back a failed legacy conversion?**  
Keep writers stopped and the migration marker absent. Operations are restartable after repairing incompatible records. To return to the old schema, restore the pre-migration backup and old release together; the application does not claim a reversible automatic down migration.

**12. How can the performance claims be reproduced and challenged?**  
Build the baseline and rebuilt client, gzip emitted JS with the supplied measurement script, and distinguish initial from deferred chunks. The recorded baseline came from the starting working tree, including pre-existing edits. Build time was not reliably captured, and local test durations do not establish production latency.

## 20. Resume bullet options

- Re-engineered a founder networking prototype into a typed React/Express modular monolith with strict API validation, durable MongoDB persistence and documented deployment.
- Replaced duplicated match histories with atomic canonical-pair updates, verified through concurrent-request and idempotency integration tests.
- Implemented revocable HttpOnly cookie sessions, server-side ownership checks, private discovery projections and CSRF protections.
- Reduced initial gzipped JavaScript from 96,470 to 64,912 bytes through dependency cleanup and profile-route code splitting; cut profile saves from two requests to one.
- Added 10 domain/API/database tests, four desktop/mobile browser journeys, CI and a non-root Docker image, with restart-persistence verification.

## 21. Further improvements

Useful next work: email verification/recovery, account deletion with a defined relationship lifecycle, block/report/moderation, accessible discovery history/undo if product research supports it, Firefox/WebKit checks, query-plan/load measurement using a representative dataset, and backup-restore automation. Optimistic concurrency for profile editing would address multi-tab overwrite risk.

Unjustified now: microservices, Kafka, Kubernetes, event sourcing, Redis added without a measured workload, global ML recommendations without training/evaluation data, or chat infrastructure added solely for a technology checklist.
