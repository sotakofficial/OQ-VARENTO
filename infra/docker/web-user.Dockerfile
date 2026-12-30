FROM node:20-alpine AS build
WORKDIR /app
COPY apps/mobile-user/package.json ./apps/mobile-user/package.json
WORKDIR /app/apps/mobile-user
RUN npm install --ignore-scripts --no-audit --no-fund
WORKDIR /app
COPY apps/mobile-user/ ./apps/mobile-user/
COPY packages/sdk/ ./packages/sdk/
COPY packages/agents/ ./packages/agents/
COPY packages/security/ ./packages/security/
RUN test -s /app/packages/security/src/secret-redaction.ts
RUN test -s /app/apps/mobile-user/assets/icon.png && test -s /app/apps/mobile-user/assets/adaptive-icon.png
WORKDIR /app/apps/mobile-user
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
COPY infra/nginx/web-user.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3000
