# OQ VARENTO local isolated stack

This Compose profile is a local staging simulation. It does not connect to Production D1, Production KV, Production billing, or Production provider credentials.

## Start

From the repository root:

    ./scripts/create-local-tls.sh
    export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
    export REDIS_PASSWORD="$(openssl rand -hex 24)"
    docker compose -f infra/docker/docker-compose.yml up --build

The local TLS certificate is self-signed and is suitable only for local testing. Browsers will show a certificate warning until the certificate is explicitly trusted.

## Four independent application surfaces

- User website / PWA: `apps/web-user`, built with Vite and served at `https://localhost/`. It owns the chat-first web experience and mounts `EmployeesStudio` and `GrowthAndFactoryStudio` only when the user opens the production studio.
- User mobile app: `apps/mobile-user`, an independent Expo app with its own package, bundle identifiers, secure storage namespace and on-device production studio.
- Owner web dashboard: `apps/web-admin`, a separate Vite application served at `https://localhost/owner/`. It uses the owner login endpoint and authenticated, read-only owner APIs. The JWT is held in page memory and is not written to LocalStorage.
- Owner mobile app: `apps/mobile-admin`, a separate Expo app with its own package, bundle identifiers, SecureStore namespace, compact LiveVoiceOrb and collapsed ThinkingAccordion.

The two web Docker images no longer build Expo mobile apps. They build their own independent web entry points. The two mobile apps remain separately buildable with Expo/EAS.

## Owner control-plane behavior

- The owner radar reads allowlisted audit event fields from the authenticated owner API; it does not return raw event payloads, secrets or stack traces.
- Workspace runs are returned only when the server can join tenant, project and employee-agent records consistently. The client rejects incomplete scope tuples.
- The five protection teams are separate from EMP-001..EMP-023. EMP-023 remains an independent employee identity.
- Capability/tool additions from the dashboard create proposal-only records in local UI state. They do not grant tools, change employee permissions or start execution.
- Approvals are read-only in this UI until signed approval metadata and the complete independent 4-Eyes decision flow are exposed by the server.
- Kill Switch status is read from the authenticated server. Activation/release controls are intentionally not exposed here because the existing endpoint does not demonstrate the required independent 4-Eyes flow.
- Live owner login requires the configured HTTPS API base and the existing ES256/JWKS trust configuration. If unavailable, the app reports `missing_credential` and fails closed.
- For Expo owner-mobile builds, configure the non-secret `EXPO_PUBLIC_API_BASE_URL` at build time. Do not place signing keys or other secrets in Expo public variables.

## Nginx routes

- User website: `/` → `web-user:3000`
- Owner dashboard: `/owner/` → `web-admin:3001`
- Owner and user login endpoints: `/api/auth/*` and `/api/user/auth/*` → local Worker
- Authenticated versioned APIs: `/api/v1/user/*` and `/api/v1/owner/*` → local Worker

## Services

- Nginx is the only published service (ports 80 and 443).
- The Cloudflare Worker runs through local Wrangler with local D1 migrations.
- PostgreSQL with pgvector, Redis and Qdrant are isolated local data services.
- The FastAPI AI engine and the video/channel-audit worker use the local Redis kill-switch key.
- The video worker processes files only inside the tenant/project/employee media directory.

## Mandatory safety defaults

- BILLING_KILL_LOCK=true
- ALLOW_PAID_FALLBACK=false
- GLOBAL_KILL_SWITCH=false (the emergency switch can also be activated through the local Redis key `oqv:global-kill-switch`)
- User realm: oq-user-auth / oq-user-apps
- Owner realm: oq-owner-auth / oq-owner-apps

Set CHANNEL_AUDIT_ALLOWED_HOSTS to a comma-separated list of approved public hostnames when channel auditing should be restricted further. The worker rejects non-HTTPS URLs, private or non-global IP resolutions, redirects, and DNS rebinding by pinning the validated DNS answers for the request.

## Local endpoints

- User PWA: https://localhost/
- Owner dashboard: https://localhost/owner/
- Nginx health: http://localhost/health/nginx
- User and owner APIs: /api/v1/user/* and /api/v1/owner/*

To stop the stack, run `docker compose -f infra/docker/docker-compose.yml down`. Add `-v` only when you intentionally want to delete local database and queue volumes.
