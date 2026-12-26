# OQ VARENTO local isolated stack

This Compose profile is a local staging simulation. It does not connect to production D1, production KV, production billing, or production provider credentials.

## Start

From the repository root:

    ./scripts/create-local-tls.sh
    export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
    export REDIS_PASSWORD="$(openssl rand -hex 24)"
    docker compose -f infra/docker/docker-compose.yml up --build

The local TLS certificate is self-signed and is suitable only for local testing. Browsers will show a certificate warning until the certificate is explicitly trusted.

## Services

- Nginx is the only published service (ports 80 and 443).
- The Cloudflare Worker runs through local Wrangler with local D1 migrations.
- PostgreSQL with pgvector, Redis and Qdrant are isolated local data services.
- The FastAPI AI engine and the video/channel-audit worker use the local Redis kill-switch key.
- The video worker processes files only inside the tenant/project/employee media directory.
- The user PWA is served from the user Expo web export.
- The owner PWA container is health-checked but its public /owner shell returns HTTP 423 until a verified owner-session gate is configured.

## Mandatory safety defaults

- BILLING_KILL_LOCK=true
- ALLOW_PAID_FALLBACK=false
- GLOBAL_KILL_SWITCH=false (the emergency switch can also be activated through the local Redis key oqv:global-kill-switch)
- User realm: oq-user-auth / oq-user-apps
- Owner realm: oq-owner-auth / oq-owner-apps

Set CHANNEL_AUDIT_ALLOWED_HOSTS to a comma-separated list of approved public hostnames when channel auditing should be restricted further. The worker rejects non-HTTPS URLs, private or non-global IP resolutions, redirects, and DNS rebinding by pinning the validated DNS answers for the request.

## Local endpoints

- User PWA: https://localhost/
- Nginx health: http://localhost/health/nginx
- Owner PWA shell: https://localhost/owner (locked with HTTP 423)
- User and owner APIs: /api/v1/user/* and /api/v1/owner/*

To stop the stack, run docker compose -f infra/docker/docker-compose.yml down. Add -v only when you intentionally want to delete local database and queue volumes.
