FROM node:20-alpine AS build
WORKDIR /app
COPY apps/mobile-admin/package.json ./apps/mobile-admin/package.json
WORKDIR /app/apps/mobile-admin
RUN npm install --ignore-scripts --no-audit --no-fund
WORKDIR /app
COPY apps/mobile-admin/ ./apps/mobile-admin/
COPY packages/sdk/ ./packages/sdk/
COPY packages/owner-assistant/ ./packages/owner-assistant/
COPY packages/security/ ./packages/security/
COPY packages/agents/ ./packages/agents/
COPY scripts/ ./scripts/
RUN node scripts/sync-mobile-admin-employee-registry.mjs
WORKDIR /app/apps/mobile-admin
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
COPY infra/nginx/web-admin.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3001
