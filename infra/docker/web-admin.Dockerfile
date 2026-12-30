FROM node:20-alpine AS build
WORKDIR /app
COPY apps/mobile-admin/package.json ./apps/mobile-admin/package.json
WORKDIR /app/apps/mobile-admin
RUN npm install --ignore-scripts --no-audit --no-fund
WORKDIR /app
COPY apps/mobile-admin/ ./apps/mobile-admin/
COPY packages/sdk/ ./packages/sdk/
COPY packages/agents/ ./packages/agents/
COPY packages/security/ ./packages/security/
# Fail early if the shared owner registry is absent from the Docker build context.
RUN test -s /app/packages/security/src/secret-redaction.ts
RUN test -s /app/packages/agents/src/registry-23.ts && test -s /app/packages/agents/src/protection-registry.ts
RUN test -s /app/apps/mobile-admin/assets/icon.png && test -s /app/apps/mobile-admin/assets/adaptive-icon.png
WORKDIR /app/apps/mobile-admin
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
COPY infra/nginx/web-admin.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3001
