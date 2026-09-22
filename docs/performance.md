# Performance evidence

Original production JavaScript, measured from the existing working tree on September 21, 2026:

- main.26131b92.js: 294,004 bytes raw; 96,470 bytes gzip (Node zlib).
- Original client lockfile: 1,499 package entries.
- Build completed, but the shell session expired before its duration could be collected. No before/after build-time claim is made.

The old discovery endpoint hydrated all founders and sorted all eligible profiles in application memory. The replacement projects public fields inside MongoDB, uses an indexed relationship lookup, returns at most 61 documents to the service, and scores 60 per batch. This bounds application memory and response size, not total database scanning: a late page for someone with a long decision history may still examine many records. Indexes support stage/industry filters and the pair join. Ranking is explicitly batch-local.

Profile saves previously required PUT plus GET /auth/me. The replacement returns the authoritative updated user in the PUT response: two requests become one. Discovery consumes the current batch locally with one POST per decision. No polling or socket connection.

Record final sizes using:

```sh
npm run build
node scripts/measure.mjs
```

Local integration-test durations include bcrypt, test database startup and machine load. They are not production endpoint benchmarks.

## Final measurement (September 22, 2026)

The final root-lockfile build emits 197,116 bytes of initial JavaScript (64,912 gzip), plus an 87,339-byte lazy profile chunk (25,474 gzip). Initial gzip JS is 32.7% smaller; all JS chunks combined are 90,386 gzip bytes, 6.3% smaller than the original. CSS is excluded. The single replacement lockfile contains 383 entries for frontend, backend and tooling; the old client alone contained 1,499.

Both the clean Docker build and local build now resolve the same root lockfile. An obsolete client/node_modules directory was removed after it caused an intermediate local build to resolve old packages. Intermediate build numbers are not used as final evidence.
