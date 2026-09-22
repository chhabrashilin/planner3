# Deployment

The deployment unit is one Node container and a durable MongoDB database, behind an HTTPS reverse proxy. A managed container service plus managed MongoDB is sufficient. No Kubernetes or Redis is required.

## Build and verify

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
docker build -t foundermatch:release .
```

The multi-stage build installs from the lockfile, compiles server and browser assets, prunes development dependencies and runs as the unprivileged node user. MongoDB-memory-server is test-only and absent from the runtime image.

## Configure the release

Create a protected, untracked production.env on the deployment host:

```dotenv
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://APPLICATION_USER:ENCODED_PASSWORD@YOUR_CLUSTER/foundermatch
APP_ORIGIN=https://founders.example.com
TRUST_PROXY=1
```

Substitute your database credentials and domain. Use separate credentials for migrations when possible: migrations need index and collMod permissions; runtime needs read/write on application collections. Percent-encode special URI password characters. Do not bake secrets into the image or commit this file.

## Database release step

1. Stop writes to an existing prototype database.
2. Take a backup with MongoDB Database Tools, using your protected credentials mechanism.
3. Run exactly one migration process:

```sh
docker run --rm --env-file production.env foundermatch:release node dist/server/migrate.js
```

4. Confirm migration success before starting the app. Re-running the command is safe after a completed migration.
5. For legacy data, follow the normalization/rollback notes in architecture.md. Do not seed a production database.

## Start behind HTTPS

```sh
docker run -d --name foundermatch --restart unless-stopped --env-file production.env -p 127.0.0.1:5000:5000 foundermatch:release
```

Run an HTTPS proxy on the host. For example, with Caddy installed and DNS pointing to the host:

```caddyfile
founders.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:5000
}
```

Allow inbound ports 80/443 for TLS provisioning and traffic. Keep 5000 private. With exactly this single proxy, TRUST_PROXY=1 is appropriate. If the hosting service has a different proxy chain, configure and verify it before exposing the app; do not blindly trust arbitrary forwarded headers.

For a managed service, publish the built image to your registry, set the same variables through its secret store, expose container port 5000, and run the migration command as a one-off release task. Set a single replica because throttling is process-local. Persist MongoDB outside the application container.

## Verify

- GET /api/health must return 200; GET /api/ready must return 200 only when MongoDB is reachable.
- Confirm the Docker health state is healthy.
- Register two controlled accounts over HTTPS, complete profiles, like each other, and confirm email contact appears for both.
- Inspect the session cookie: __Host-session, Secure, HttpOnly, SameSite=Lax, Path=/.
- Sign out; replaying the former cookie must return 401.
- Restart the app and database independently; profiles/decisions must persist.
- Inspect structured logs for request IDs and unexpected failures.

The SPA supports direct navigation to /profile and /matches. API errors remain JSON; missing API routes are not rewritten to HTML. HTML is not long-term cached; fingerprinted assets are cached for one year.

## Maintenance and rollback

Back up MongoDB on a schedule and test restoring it into an isolated database. A Docker volume alone is not a backup. Monitor readiness, error rates and storage capacity. Use least-privilege credentials and network restrictions. Rebuild regularly and run npm audit in CI.

For a code-only rollback with the same schema, replace the image with the prior tested release. For a schema rollback, restore the pre-migration backup and its matching release while writes are stopped. The initial conversion has no down migration.

## External work still required

A public deployment requires your hosting/registry account, MongoDB credentials, domain/DNS, TLS proxy or managed TLS, backup policy and operational owner. No public deployment has been performed. Before a broad launch, add email verification, recovery, account deletion and abuse/moderation workflows; the current release is suitable for a controlled demo with these limits disclosed.

## Reproduce the isolated container smoke test

The optional scripts/container-smoke.mjs utility targets a disposable local app at port 5101 and uses fictional credentials. Use fresh resource names below, separate from development or production data:

```sh
docker network create foundermatch-review
docker run -d --name foundermatch-review-db --network foundermatch-review --mount source=foundermatch-review-data,target=/data/db mongo:7.0
docker build -t foundermatch:review .
docker run --rm --network foundermatch-review -e MONGODB_URI=mongodb://foundermatch-review-db:27017/review -e APP_ORIGIN=https://review.example.test foundermatch:review node dist/server/migrate.js
docker run -d --name foundermatch-review-app --network foundermatch-review -p 127.0.0.1:5101:5000 -e MONGODB_URI=mongodb://foundermatch-review-db:27017/review -e APP_ORIGIN=https://review.example.test foundermatch:review
node -e "require('fs').mkdirSync('.local', {recursive:true})"
node scripts/container-smoke.mjs create
docker restart foundermatch-review-db foundermatch-review-app
node scripts/container-smoke.mjs verify
```

Wait for /api/ready to return 200 before each smoke-script invocation. This checks production cookie attributes using an explicit HTTP test client; it does not establish browser HTTPS/TLS correctness. That still requires the configured deployment proxy.

After verification, remove these disposable containers, volume and network. The temporary .local/container-session.txt contains only the test session and should also be removed. Never substitute a real database volume into this cleanup:

```sh
docker rm -f foundermatch-review-app foundermatch-review-db
docker volume rm foundermatch-review-data
docker network rm foundermatch-review
docker image rm foundermatch:review
```
