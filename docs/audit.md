# Reconstruction audit

Baseline: September 21, 2026. Existing working-tree edits to server, seed, manifests, README and swipe UI were treated as the starting implementation.

## Product

FounderMatch helps early-stage founders discover collaborators through professional profiles and private like/pass decisions. Mutual likes unlock email contact. Essential journeys: registration, login/logout, profile editing, filtered discovery, decisions and mutual matches. No implemented chat, AI, geolocation or notification product exists to preserve.

## Findings

- Auth modules read JWT configuration before dotenv initializes and fall back to a public constant. Tokens persist in localStorage; logout cannot revoke them. No validation or throttling; database errors reach users.
- Discovery and profile reads omit only passwords, exposing email, preferences and private relationship histories.
- Database failure silently creates an unrelated ephemeral database. Seed starts another ephemeral database, deletes every founder, and bypasses password hashing through insertMany.
- Likes and duplicated match arrays require multiple read/modify/save operations across accounts. Concurrent requests lose updates or fail to match. Embedded histories grow without bounds.
- Discovery hydrates all founders, filters/scores/sorts in JavaScript, then slices 20. No pagination. Weighted rules are falsely called ML; distance preferences do nothing.
- Failed swipes still advance; repeated clicks race; both stacked cards accept gestures; drag velocity is incorrectly treated as a scalar. Errors masquerade as empty lists. Profile save refetches the user and starts an uncleared timer. Auth has redundant token/user/boolean state.
- Fixed-height cards, inaccessible icon controls, modal without focus handling, duplicated form CSS and heavy decoration.
- Unused framer-motion/socket client; unnecessary gesture/spring layers; unauthenticated socket server supports forged notifications and arbitrary room joins.
- Obsolete CRA build graph. No tests, CI, migrations, deployment or graceful shutdown. Docs describe unsupported Node versions and hypothetical features.

## Replacement

React/TypeScript/Vite; one fetch client; session context; route-local results and form drafts. Express modular monolith with shared validated contracts, scoring, application services and MongoDB collections. Revocable opaque cookie sessions. Atomic relationship document per unordered pair. Same-origin static/API deployment. No sockets or speculative integrations.

## Baseline method

Build old frontend before replacement; compare emitted raw/gzip JavaScript and build timings on this machine, with cache caveats. Compare dependency counts and workflow request counts. No claims about production latency or traffic.
