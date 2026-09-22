# Architecture

## Product and boundaries

The primary user is a founder looking for a collaborator, co-founder, mentor or advisor. The workflow is: create an account, describe skills/company, browse relevant profiles, express interest, then email a mutual match.

The application is one deployable service plus MongoDB. React runs in the browser; Express owns validation, identity, authorization and persistence. No frontend code accesses a database. No external API is required. Email links invoke the user's mail client; they do not send email from the server.

## Modules

- shared/contracts.ts: strict request schemas; normalized tags; safe HTTP(S) links; inferred domain/response types. shared/constants.ts keeps route options independent of the validation bundle.
- client/src/api.ts: same-origin fetch, timeout, cancellation, error contract and session expiry signal.
- client/src/auth.tsx: current authenticated user, bootstrap and server logout. Authentication derives from the user; no second boolean/token source of truth.
- client/src/pages: route-specific results and form drafts. Discover and Matches use URL filters/cursors. Profile updates context from the server's mutation response.
- server/app.ts: transport, throttles, origin guard, validation, HTTP errors, security headers and static delivery.
- server/auth.ts: opaque session creation, hashing, lookup, expiry and revocation.
- server/services.ts: bounded discovery queries, profile replacement, pair decisions and paginated matches.
- server/scoring.ts: pure, deterministic compatibility calculation.
- server/db.ts: typed collections, connection policy and explicit response projections.
- server/migrations.ts: versioned, offline migration and indexes/validators.

## State ownership

| State                           | Owner                            | Failure / refresh behavior                                |
| ------------------------------- | -------------------------------- | --------------------------------------------------------- |
| Account, profile, preferences   | MongoDB                          | Server response is authoritative                          |
| Session token                   | HttpOnly cookie; hash in MongoDB | 7-day absolute expiry, immediate logout revocation        |
| Current user                    | Auth provider                    | One bootstrap read, replaced by profile mutation response |
| Discovery filters / page cursor | URL                              | Refresh and navigation preserve filters                   |
| Candidate batch, matches page   | Route-local state                | Abort stale requests; explicit reload on failure          |
| Unsaved fields                  | Native form controls             | Local draft; navigation discards unsaved changes          |
| Pending decision                | Route-local guard                | Buttons disabled; card removed only after success         |

No server-response cache exists. Small batched responses are fetched on route entry. This avoids cache invalidation complexity for frequently changing decisions. There are no polling loops. The profile editor and Zod validation are a separate lazy-loaded chunk.

## Authentication and authorization

Registration validates email/name/password, enforces a 12-character minimum and bcrypt's 72-byte limit, and hashes at cost 12. Normalized emails have a unique index. Login runs bcrypt even for unknown accounts to avoid the largest timing distinction.

A fresh 32-byte random token is returned only as a cookie. MongoDB stores its SHA-256 hash with founder ID and expiry. Login rotates the caller's current session; logout deletes it. Every protected request checks expiry directly, without relying on asynchronous TTL cleanup. Deleting a session makes a copied cookie unusable.

Production cookie: __Host-session, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain. Mutations require the configured Origin, JSON content type and a custom request header. The server grants no cross-origin CORS access. This includes login/logout to prevent login CSRF. The app requires same-origin API deployment.

Profile updates always use the authenticated founder ID. Clients cannot submit IDs or relationship fields in the strict update contract. Discovery exposes only id, name, validated public profile and heuristic score. Email is returned only in the current user's record or a mutual match. Arbitrary account-by-ID reads were removed.

These choices follow [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## Entities and indexes

**founders**: ObjectId, normalized unique email, bcrypt password, name, profile, preferences and timestamps. Indexes: unique email; stage + _id; industry + _id. Profiles contain bounded tag arrays, not relationship histories.

**relationships**: canonical string _id formed as lower-ID:higher-ID, two participant ObjectIds, optional low/high decisions, derived matched flag and matchedAt. The unique primary key prevents duplicate pairs. Compound indexes on each participant + matched + _id support match pages. Database validation enforces participant ordering, key identity and mutual-like match consistency. MongoDB does not provide foreign keys; the service validates the target and no deletion endpoint exists.

**sessions**: hashed token primary key, founder ID, expiresAt. TTL expiry index and founder index. Sessions survive app restarts and need no JWT signing key.

**migrations**: completion records. Migrations run as a separate release step; startup refuses an uninitialized database.

## Critical workflows

### Discovery

Authenticate -> parse URL filters -> apply private stage/industry preferences -> sort candidates by ObjectId -> project public fields -> lookup decisions by indexed canonical pair key -> exclude already-decided profiles -> limit 61 -> score at most 60 -> return 60 and a continuation cursor.

Ranking occurs within each cursor batch. The cursor refers to the last database-order item, not the last score-sorted item, so pagination has no overlap. This bounds records returned to Node, but not all MongoDB work: large exclusions can still require scanning. Filter changes and concurrent profile edits can change membership between pages; no snapshot isolation is claimed.

### Decisions and mutual matching

The service checks self/target validity, then updates the single pair document using an aggregation update pipeline. It sets only the caller's decision if absent, derives matched from both decisions and sets matchedAt once. MongoDB serializes the single-document write, so simultaneous likes converge on a match. A duplicate-key race during initial upsert retries against the winning record. Repeating the same decision is idempotent; changing it returns 409.

The response to the first concurrent like may say unmatched before the other write commits. Both users see the resulting match on their next match-list request. There is no real-time notification promise.

This uses [MongoDB single-document atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/), avoiding a transaction across duplicated account arrays.

### Matches

Read at most 31 pair records for the authenticated participant, then fetch the other founders in one batched query. Return 30 matches with contact email and a cursor. This is two service-level queries per page, not one query per matched person. Authentication adds its session/account reads.

## Legacy migration and rollback

Stop writers and take a mongodump backup before running db:migrate. Run only one migration process. The migration is designed for restart after failure, not for online concurrent migration.

It prechecks duplicate normalized emails; converts profile defaults/tags; preserves IDs and bcrypt hashes; hashes legacy plaintext seed passwords; converts likes/passes/match arrays; preserves available match dates; creates indexes/validators; removes the old relationship arrays; and records completion last. Existing recorded matches take precedence over contradictory passes. Dangling references and self-decisions are skipped. If an old record has invalid required fields or a URL rejected by the new contract, repair the backup/source deliberately and rerun.

Unsupported twitter/profileImage fields and nonfunctional maxDistance preferences are removed during normalization. Back up if those values matter. Existing website and LinkedIn fields are retained after validation. No old JWT survives the new authentication scheme; users sign in again. Previously exposed plaintext credentials should be treated as compromised; demo accounts should remain demo-only.

A migration failure leaves its marker absent, so startup stays blocked. For rollback, restore the backup and run the old release against that restored database; do not point old code at the migrated schema. There is no automatic down migration.

## Operational behavior

Server logs JSON method/path/status/duration/request ID, not request bodies, cookies, passwords or connection URIs. Unexpected errors log their type and server stack locations. Responses contain safe messages and request IDs. The health endpoint tests process liveness; readiness pings MongoDB with a deadline. Connection selection, sockets, requests and browser fetches have deadlines. Shutdown stops accepting requests, drains connections and closes MongoDB, with a bounded forced shutdown.

One process owns the rate-limit store: 180 API requests/minute and 30 auth attempts/15 minutes per IP. Limits reset on restart and are not shared across replicas. Deploy one instance until shared throttling is required. A trusted edge proxy should terminate HTTPS and restrict backend access.

## Decisions

1. **Retain MongoDB; use its driver directly.** Existing product data and identities use MongoDB. Explicit small schemas/queries need neither a generic repository nor Mongoose hooks. PostgreSQL would provide foreign keys but introduces a cross-database migration without a current product benefit.
2. **Canonical pair document.** A pair is the atomic invariant boundary. It replaces duplicated account arrays and prevents match drift. Separate directed edges plus a match table would require transaction/reconciliation logic.
3. **Opaque sessions over JWTs.** This application already depends on a database; immediate revocation and simple cookies are more useful than stateless verification. The tradeoff is a session lookup per protected request.
4. **URL state plus route-local results.** The app has few screens and short lists. A global cache/store would add invalidation rules without clear value. Profile saves reuse the returned authoritative user.
5. **Batch ranking over global ranking.** Bounded application work and transparent behavior are preferable to scoring the entire population on every request. At larger scale, candidate generation needs measurement before introducing search infrastructure.
6. **No sockets, Redis or queues.** There is no chat or background integration requirement. Explicit refresh is truthful and reliable.
7. **TypeScript plus runtime validation.** Types prevent internal contract drift; strict schemas protect the untrusted boundary. Database validators enforce the critical pair invariant even for non-HTTP writes.
8. **Same-origin deployment.** One static/API origin removes CORS complexity and supports strong cookie/CSRF rules. Hosting the UI and API on unrelated origins is intentionally unsupported.
